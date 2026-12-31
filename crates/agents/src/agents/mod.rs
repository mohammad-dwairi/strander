//! The apps that use Strander, for the person: what they see of them, and what they say about them.

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;
use std::{fs, io};

use serde::Serialize;
use strander_core::code::github::GitHub;
use strander_core::foundation::local_files::LocalError;
use strander_core::foundation::values::Id;
use strander_core::records::{AppName, Records};
use time::OffsetDateTime;
use tokio::sync::{Mutex, OnceCell};
use tokio::time::timeout;
use ts_rs::TS;

use crate::access::{
    AllowedApp, AppCommands, COVERS, Extension, Helper, KnownApp, WaitingApp, is_of,
};
use crate::apps::Apps;
use crate::claims::Claim;
use crate::door::Door;
use crate::open::OpenNow;
use crate::sessions::{Agent, Answer};

/// For how long the page waits for something new before it asks again.
const LONGEST_WATCH: Duration = Duration::from_secs(25);

/// Where the extension is that another app was given to open.
const LENT: &str = "opened-extension";

/// The apps that use Strander, and what the person allowed them. Clones are the same one.
#[derive(Clone)]
pub struct Agents(Arc<Shared>);

struct Shared {
    apps: Apps,
    is_started: OnceCell<()>,
    /// Held while access is changed, so that what is on the disk and what is open go together.
    changing: Mutex<Option<Door>>,
}

/// All that the page shows of AI access.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AgentsState {
    /// Changes with everything below.
    pub version: u32,
    /// Changes when an app changed something in the records.
    pub changes: u32,
    pub is_on: bool,
    /// What connects an app.
    pub commands: AppCommands,
    pub allowed: Vec<AllowedApp>,
    /// The apps that want to use Strander, for the person to decide.
    pub waiting: Vec<WaitingApp>,
    /// The apps that did something, the last one first.
    pub agents: Vec<Agent>,
    /// The tickets that they have taken.
    pub claims: Vec<Claim>,
}

/// Why AI access could not be changed.
#[derive(Debug, thiserror::Error)]
pub enum AccessError {
    #[error("What is allowed could not be read or written: {0}")]
    File(#[from] LocalError),
    #[error("Strander cannot be reached by other apps: {0}")]
    NoDoor(std::io::Error),
}

impl Agents {
    /// The apps that use `records`, which are in `data_folder`.
    pub fn new(records: Records, github: GitHub, data_folder: &Path, helper: Helper) -> Self {
        Self(Arc::new(Shared {
            apps: Apps::new(records, github, data_folder, helper),
            is_started: OnceCell::new(),
            changing: Mutex::new(None),
        }))
    }

    /// The whole line that adds Strander to an app, for the terminal in which the person asked for it.
    #[must_use]
    pub fn command_for(&self, app: KnownApp) -> String {
        self.0.apps.helper().command_for(app)
    }

    /// The extension that adds Strander to an app. `icon` is a PNG.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be packed.
    pub fn extension(&self, icon: &[u8]) -> io::Result<Extension> {
        self.0.apps.helper().extension(icon)
    }

    /// Puts the extension where another app can open it, in the place of the one from the last time.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be written.
    pub fn lend_extension(&self, icon: &[u8]) -> io::Result<PathBuf> {
        let Extension { file_name, bytes } = self.extension(icon)?;
        let folder = self.0.apps.data_folder().join(LENT);
        fs::create_dir_all(&folder)?;
        let file = folder.join(file_name);
        fs::write(&file, bytes)?;
        Ok(file)
    }

    /// Reads what the person allowed, and lets apps connect if they said so. Everything else here does that first.
    pub async fn start(&self) {
        let start = async || {
            let apps = &self.0.apps;
            if let Err(error) = apps.read_access().await {
                log::error!("AI access is off, because what was allowed is not known: {error}");
                return;
            }
            let is_on = apps.state().access.is_on;
            if is_on {
                let mut door = self.0.changing.lock().await;
                match Door::open(apps.clone()).await {
                    Ok(open) => *door = Some(open),
                    Err(error) => log::error!("No app can reach Strander: {error}"),
                }
            }
            apps.changed();
        };
        self.0.is_started.get_or_init(start).await;
    }

    pub async fn look(&self) -> AgentsState {
        self.start().await;
        self.snapshot()
    }

    /// Waits until something is not as in the version `since`, and not for ever.
    pub async fn watch(&self, since: u32) -> AgentsState {
        self.start().await;
        let mut version = self.0.apps.versions();
        // Either way what is there now is right.
        timeout(LONGEST_WATCH, version.wait_for(|now| *now != since))
            .await
            .ok();
        self.snapshot()
    }

    /// Lets apps connect, or ends every connection.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept, or when no app could reach Strander.
    pub async fn turn(&self, is_on: bool) -> Result<AgentsState, AccessError> {
        self.start().await;
        let mut door = self.0.changing.lock().await;
        if is_on && door.is_none() {
            let open = Door::open(self.0.apps.clone())
                .await
                .map_err(AccessError::NoDoor)?;
            self.0.apps.keep(|access| access.is_on = true).await?;
            *door = Some(open);
        } else if !is_on {
            self.0.apps.keep(|access| access.is_on = false).await?;
            // Whoever is connected goes with it.
            *door = None;
            let mut state = self.0.apps.state();
            state.waiting.clear();
            state.sessions.clear();
            state.open.clear();
            state.claims.end_all();
        }
        self.0.apps.changed();
        Ok(self.snapshot())
    }

    /// Takes what the person says about an app that waits, and whether it can use Personal too.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept.
    pub async fn decide(
        &self,
        app: AppName,
        is_allowed: bool,
        uses_personal: bool,
    ) -> Result<AgentsState, AccessError> {
        self.start().await;
        let _changing = self.0.changing.lock().await;
        // Nobody is allowed who does not ask: the person decides about what they see.
        if is_allowed
            && self
                .0
                .apps
                .state()
                .waiting
                .iter()
                .any(|(_, waits)| *waits == app)
        {
            let allowed_at = OffsetDateTime::now_utc();
            let name = app.clone();
            self.0
                .apps
                .keep(|access| {
                    access.forget(&name);
                    access.allowed.push(AllowedApp {
                        name,
                        allowed_at,
                        covers: COVERS,
                        uses_personal,
                    });
                })
                .await?;
        } else if !is_allowed {
            // Who may not do all of it may do nothing, also not what was allowed before.
            self.0.apps.keep(|access| access.forget(&app)).await?;
        }
        let mut state = self.0.apps.state();
        let (decided, waiting) =
            (state.waiting.drain(..)).partition::<Vec<_>, _>(|(_, waits)| *waits == app);
        state.waiting = waiting;
        if !is_allowed {
            state
                .refused
                .extend(decided.into_iter().map(|(connection, _)| connection));
            state.claims.end_all_by(&app);
        }
        drop(state);
        self.0.apps.changed();
        Ok(self.snapshot())
    }

    /// Lets an app that is allowed use Personal, or keeps it from that. It holds for the next thing that the app asks for.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept.
    pub async fn allow_personal(
        &self,
        app: &AppName,
        uses_personal: bool,
    ) -> Result<AgentsState, AccessError> {
        self.start().await;
        let _changing = self.0.changing.lock().await;
        self.0
            .apps
            .keep(|access| {
                for allowed in access.allowed.iter_mut().filter(|one| one.name == *app) {
                    allowed.uses_personal = uses_personal;
                }
            })
            .await?;
        self.0.apps.changed();
        Ok(self.snapshot())
    }

    /// Takes back that an app is allowed. It has to ask again.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept.
    pub async fn forget(&self, app: &AppName) -> Result<AgentsState, AccessError> {
        self.start().await;
        let _changing = self.0.changing.lock().await;
        self.0.apps.keep(|access| access.forget(app)).await?;
        let mut state = self.0.apps.state();
        for session in &mut state.sessions {
            if is_of(&session.agent.app, app) {
                session.is_shown = false;
            }
        }
        state.claims.end_all_by(app);
        drop(state);
        self.0.apps.changed();
        Ok(self.snapshot())
    }

    /// Gives an agent the answer of the person. An answer that comes too late does nothing.
    pub fn answer(&self, answer: &Answer) {
        let is_taken =
            (self.0.apps.state().sessions.iter_mut()).any(|session| session.answer(answer));
        if is_taken {
            self.0.apps.changed();
        }
    }

    /// Takes an agent out of sight, until it does something again.
    pub fn dismiss(&self, agent: Id) {
        let mut state = self.0.apps.state();
        state
            .sessions
            .retain(|session| session.agent.id != agent || session.agent.is_here);
        for session in &mut state.sessions {
            if session.agent.id == agent {
                session.is_shown = false;
            }
        }
        drop(state);
        self.0.apps.changed();
    }

    /// Takes what the window of this label shows.
    pub fn note_open(&self, window: &str, open: OpenNow) {
        self.0.apps.state().open.note(window, open);
    }

    /// The person went to a window, which counts for "this" until they go to another one.
    pub fn note_front(&self, window: &str) {
        self.0.apps.state().open.came_to_front(window);
    }

    /// The person closed a window that goes on out of sight.
    pub fn note_hidden(&self, window: &str) {
        self.0.apps.state().open.hid(window);
    }

    /// A window is gone, and with it what it showed.
    pub fn forget_window(&self, window: &str) {
        self.0.apps.state().open.forget(window);
    }

    fn snapshot(&self) -> AgentsState {
        let version = *self.0.apps.versions().borrow();
        let state = self.0.apps.state();
        let mut agents: Vec<_> = (state.sessions.iter())
            .filter(|session| session.is_shown)
            .map(|session| session.agent.clone())
            .collect();
        agents.sort_by_key(|agent| std::cmp::Reverse(agent.at));
        let mut waiting: Vec<WaitingApp> = Vec::new();
        for (_, name) in &state.waiting {
            if !waiting.iter().any(|app| app.name == *name) {
                waiting.push(WaitingApp {
                    name: name.clone(),
                    covered: state.access.covered(name),
                    used_personal: state.access.uses_personal(name),
                });
            }
        }
        AgentsState {
            version,
            changes: state.changes,
            is_on: state.access.is_on,
            commands: self.0.apps.helper().commands(),
            allowed: state.access.allowed.clone(),
            waiting,
            agents,
            claims: state.claims.all(),
        }
    }
}
