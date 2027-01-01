//! The connection of one app, and what it asks for by it.

mod allowing;
mod asking;
mod claiming;

use std::path::Path;
use std::time::Duration;

use serde_json::{Map, Value};
use strander_core::foundation::values::Id;
use strander_core::records::{AppName, Records};

use crate::access::agent_name;
use crate::actions::{self, Action, Around, Done, Refusal};
use crate::apps::Apps;
use crate::open::OpenNow;
use crate::sessions::{AgentStatus, Session};
use crate::wire::Beginning;

/// For how long an app waits for the person, whatever it says that it can.
const LONGEST_PATIENCE: Duration = Duration::from_secs(1800);
/// How many apps that finished and went stay in sight.
const MOST_FINISHED: usize = 5;
/// How many agents of one connection are told apart.
const MOST_AGENTS: usize = 50;

/// The connection of one app. It is gone when this is dropped.
pub(crate) struct Connection {
    apps: Apps,
    id: Id,
    app: AppName,
    patience: Duration,
}

/// What the person has open, for one app.
#[derive(Default)]
struct OpenFor {
    open: Option<OpenNow>,
    /// What the other windows show. Of one that it may not know of nothing is said.
    elsewhere: Vec<OpenNow>,
    /// Whether something is open that the app may not know of.
    is_kept_back: bool,
}

/// Who asks for something by a connection: the app, or one of its agents.
struct Caller {
    /// The session of it.
    id: Id,
    /// The name under which everything is done.
    app: AppName,
}

impl Connection {
    pub(crate) fn new(apps: Apps, app: AppName, patience: Duration) -> Self {
        Self {
            apps,
            id: Id::new(),
            app,
            patience: patience.min(LONGEST_PATIENCE),
        }
    }

    /// What the AI is told at its start, when the person allowed the app already. They are not asked for it and see nothing of
    /// it, because every session of the app begins so, whatever it is about.
    pub(crate) async fn begin(&self, folder: &Path) -> Option<Beginning> {
        if !self.apps.state().access.has(&self.app) {
            return None;
        }
        let claims = self.apps.state().claims.by_ticket();
        match actions::begin(&self.records(&self.app), &claims, folder).await {
            Ok(beginning) => Some(beginning),
            Err(refusal) => {
                log::warn!("An app got no overview at its start: {}", refusal.0);
                None
            }
        }
    }

    /// Does what the app asked for, once the person allows it, and gives the words for its AI.
    pub(crate) async fn call(
        &self,
        action: &str,
        mut arguments: Map<String, Value>,
    ) -> Result<String, Refusal> {
        let agent = arguments.remove(actions::AGENT);
        let action = Action::parse(action, arguments)?;
        self.wait_until_allowed().await?;
        let caller = self.caller(agent)?;
        self.with_session(&caller, Session::note_call);
        self.apps.changed();
        match action {
            Action::ReportStatus(says) => self.report(&caller, says).await,
            Action::AskPerson(asks) => self.ask(&caller, asks).await,
            Action::ClaimTicket(takes) => {
                let done = self.claim(&caller, takes).await?;
                Ok(self.note(&caller, done))
            }
            Action::ReleaseTicket(takes) => {
                let done = self.release(&caller, takes).await?;
                Ok(self.note(&caller, done))
            }
            action => {
                let OpenFor {
                    open,
                    elsewhere,
                    is_kept_back,
                } = self.open().await;
                let claims = self.apps.state().claims.by_ticket();
                let around = Around {
                    open: open.as_ref(),
                    elsewhere: &elsewhere,
                    is_kept_back,
                    app: &self.app,
                    claims: &claims,
                    github: self.apps.github(),
                };
                let done = actions::run(&self.records(&caller.app), &around, action).await?;
                for ticket in &done.finished {
                    if self.apps.state().claims.end(*ticket) {
                        self.apps.changed();
                    }
                }
                Ok(self.note(&caller, done))
            }
        }
    }

    /// Notes what was changed, for the person to see, and gives the words for the AI.
    fn note(&self, caller: &Caller, done: Done) -> String {
        if done.is_change {
            self.with_session(caller, |session| session.agent.about = done.about);
            let mut state = self.apps.state();
            state.changes = state.changes.wrapping_add(1);
            drop(state);
            self.apps.changed();
        }
        done.value.to_string()
    }

    /// The agent that calls, which is a new one with the first call under its name.
    fn caller(&self, agent: Option<Value>) -> Result<Caller, Refusal> {
        let app = match agent {
            None | Some(Value::Null) => self.app.clone(),
            Some(agent) => (agent.as_str())
                .and_then(|agent| agent_name(&self.app, agent))
                .ok_or_else(|| {
                    Refusal::new("`agent` is a short name in one line, such as Tester.")
                })?,
        };
        let mut state = self.apps.state();
        let mut own = (state.sessions.iter()).filter(|session| session.connection == self.id);
        if let Some(known) = own.clone().find(|session| session.agent.app == app) {
            let id = known.agent.id;
            return Ok(Caller { id, app });
        }
        if own.by_ref().count() >= MOST_AGENTS {
            return Err(Refusal::new(
                "Too many agents gave a name here. Use the name of one that finished.",
            ));
        }
        let session = Session::new(self.id, app.clone());
        let id = session.agent.id;
        state.sessions.push(session);
        Ok(Caller { id, app })
    }

    /// The records as whoever asks may see them.
    fn records(&self, by: &AppName) -> Records {
        self.apps.records().for_app(by.clone())
    }

    /// What the person has open, when the app may know it.
    async fn open(&self) -> OpenFor {
        let (open, mut elsewhere) = {
            let state = self.apps.state();
            let elsewhere: Vec<_> = state.open.others().cloned().collect();
            (state.open.front().cloned(), elsewhere)
        };
        let Some(now) = &open else {
            return OpenFor::default();
        };
        // Whatever is not known to be open to AI is kept back, also when that cannot be read.
        let access = self.apps.records().read_ai_access().await.ok();
        let is_known = |open: &OpenNow| {
            (access.as_ref())
                .is_some_and(|access| access.is_open(open.workspace_id, open.project_id))
        };
        elsewhere.retain(is_known);
        let is_known = is_known(now);
        OpenFor {
            open: open.filter(|_| is_known),
            elsewhere,
            is_kept_back: !is_known,
        }
    }

    /// What `does` gives, or nothing when the session is gone.
    fn with_session<T>(&self, caller: &Caller, does: impl FnOnce(&mut Session) -> T) -> Option<T> {
        let mut state = self.apps.state();
        let mut sessions = state.sessions.iter_mut();
        sessions.find(|one| one.agent.id == caller.id).map(does)
    }
}

impl Drop for Connection {
    fn drop(&mut self) {
        let mut state = self.apps.state();
        state
            .waiting
            .retain(|(connection, _)| *connection != self.id);
        state.refused.retain(|connection| *connection != self.id);
        state.claims.end_all_of(self.id);
        // Who finished stays in sight, for the person who was away.
        state.sessions.retain_mut(|session| {
            if session.connection != self.id {
                return true;
            }
            session.agent.is_here = false;
            session.is_shown && session.agent.status == AgentStatus::Finished
        });
        let gone = state
            .sessions
            .iter()
            .filter(|session| !session.agent.is_here)
            .count();
        let mut over = gone.saturating_sub(MOST_FINISHED);
        state.sessions.retain(|session| {
            let is_over = !session.agent.is_here && over > 0;
            over -= usize::from(is_over);
            !is_over
        });
        drop(state);
        self.apps.changed();
    }
}
