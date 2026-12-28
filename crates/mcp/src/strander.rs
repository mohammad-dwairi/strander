//! The way to the open Strander. It is found with the first action, and again after Strander was closed and opened.

use std::path::Path;
use std::path::PathBuf;

use serde_json::{Map, Value};
use strander_agents::wire::Beginning;
#[cfg(unix)]
use strander_agents::wire::FromHelper;

/// What an AI reads when there is nobody to ask.
#[cfg_attr(not(unix), expect(dead_code, reason = "only a socket tells it"))]
const NOT_OPEN: &str = "Strander does not answer. Either it is not open, or AI access is turned off in it. Ask the person to open Strander and to look at \"AI access\" in the menu of the gear.";

/// The app that started this program, as it says itself.
#[derive(Debug, Clone, Default)]
pub(crate) struct App {
    name: String,
    /// For how many seconds it waits for an answer before it gives a call up.
    patience: u32,
}

impl App {
    pub(crate) fn new(name: &str, title: Option<&str>) -> Self {
        // Claude Code waits as long as it takes. What others do is not known, and a minute is common.
        let patience = if name == "claude-code" { 1500 } else { 50 };
        let name = title
            .filter(|title| !title.trim().is_empty())
            .unwrap_or(name)
            .to_owned();
        Self { name, patience }
    }
}

pub(crate) struct Strander {
    #[cfg_attr(not(unix), expect(dead_code, reason = "only a socket is there"))]
    socket: PathBuf,
    #[cfg(unix)]
    line: tokio::sync::Mutex<Option<unix::Line>>,
}

impl Strander {
    pub(crate) fn new(data_folder: &Path) -> Self {
        Self {
            socket: strander_agents::wire::socket(data_folder),
            #[cfg(unix)]
            line: tokio::sync::Mutex::new(None),
        }
    }

    #[cfg(not(unix))]
    pub(crate) async fn call(
        &self,
        _app: App,
        _action: &str,
        _arguments: Map<String, Value>,
    ) -> Result<String, String> {
        Err("Strander can only be reached on a Mac.".to_owned())
    }

    #[cfg(not(unix))]
    pub(crate) async fn begin(&self, _app: App, _folder: &Path) -> Option<Beginning> {
        None
    }

    /// Asks the open Strander what an AI in `folder` is told at its start. It says nothing to an app that is not allowed.
    #[cfg(unix)]
    pub(crate) async fn begin(&self, app: App, folder: &Path) -> Option<Beginning> {
        let folder = folder.to_owned();
        let answer = self.ask(&app, |id| FromHelper::Begin { id, folder }).await;
        let answer = answer.ok()?.wait().await?;
        if !answer.is_done {
            return None;
        }
        serde_json::from_str(&answer.text).ok()
    }

    /// Has the open Strander do an action, and gives its words: the result, or why it did nothing.
    #[cfg(unix)]
    pub(crate) async fn call(
        &self,
        app: App,
        action: &str,
        arguments: Map<String, Value>,
    ) -> Result<String, String> {
        let action = action.to_owned();
        let call = |id| FromHelper::Call {
            id,
            action,
            arguments,
        };
        match self.ask(&app, call).await?.wait().await {
            Some(answer) if answer.is_done => Ok(answer.text),
            Some(answer) => Err(answer.text),
            None => Err("Strander was closed, or AI access was turned off, before it answered. What you asked for may be done or not: look before you do it again.".to_owned()),
        }
    }

    #[cfg(unix)]
    async fn ask(
        &self,
        app: &App,
        says: impl FnOnce(u64) -> FromHelper,
    ) -> Result<unix::Asked, String> {
        let mut line = self.line.lock().await;
        // One that Strander ended is only noticed once something is asked of it.
        if line.as_ref().is_none_or(unix::Line::is_over) {
            let new = unix::Line::open(&self.socket, app).await;
            *line = Some(new.map_err(|_| NOT_OPEN.to_owned())?);
        }
        match line.as_ref() {
            Some(line) => Ok(line.ask(says)),
            None => Err(NOT_OPEN.to_owned()),
        }
    }
}

#[cfg(unix)]
mod unix {
    use std::collections::HashMap;
    use std::io::Result;
    use std::path::Path;
    use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

    use strander_agents::wire::{FromHelper, FromStrander, VERSION};
    use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
    use tokio::net::UnixStream;
    use tokio::sync::{mpsc, oneshot};
    use tokio::task::JoinSet;

    use super::App;

    /// Who waits for an answer, by the id of the call, or nothing once Strander ended the connection.
    type Waiters = Option<HashMap<u64, oneshot::Sender<FromStrander>>>;
    type Waiting = Arc<Mutex<Waiters>>;

    /// A connection with the open Strander, over which several actions can go at once.
    pub(super) struct Line {
        says: mpsc::UnboundedSender<FromHelper>,
        waiting: Waiting,
        last: Mutex<u64>,
        /// One reads and one writes. They end with this.
        _tasks: JoinSet<()>,
    }

    /// An action on its way. When this is dropped before its end, Strander is told that nobody waits any more.
    pub(super) struct Asked {
        id: u64,
        answer: oneshot::Receiver<FromStrander>,
        says: mpsc::UnboundedSender<FromHelper>,
        waiting: Waiting,
    }

    impl Line {
        pub(super) async fn open(socket: &Path, app: &App) -> Result<Self> {
            let (reader, mut writer) = UnixStream::connect(socket).await?.into_split();
            let waiting = Waiting::new(Mutex::new(Some(HashMap::new())));
            let (says, mut said) = mpsc::unbounded_channel::<FromHelper>();
            let mut tasks = JoinSet::new();

            tasks.spawn(async move {
                while let Some(says) = said.recv().await {
                    let Ok(mut line) = serde_json::to_vec(&says) else {
                        continue;
                    };
                    line.push(b'\n');
                    if writer.write_all(&line).await.is_err() {
                        return;
                    }
                }
            });
            let answers = waiting.clone();
            tasks.spawn(async move {
                let mut lines = BufReader::new(reader).lines();
                while let Ok(Some(line)) = lines.next_line().await {
                    let Ok(answer) = serde_json::from_str::<FromStrander>(&line) else {
                        break;
                    };
                    let waits = locked(&answers)
                        .as_mut()
                        .and_then(|all| all.remove(&answer.id));
                    if let Some(waits) = waits {
                        waits.send(answer).ok();
                    }
                }
                // Nobody gets an answer any more, and whoever waits learns it so.
                *locked(&answers) = None;
            });

            let hello = FromHelper::Hello {
                version: VERSION,
                app: app.name.clone(),
                patience: app.patience,
            };
            says.send(hello).ok();
            Ok(Self {
                says,
                waiting,
                last: Mutex::new(0),
                _tasks: tasks,
            })
        }

        /// Whether Strander ended it.
        pub(super) fn is_over(&self) -> bool {
            locked(&self.waiting).is_none()
        }

        pub(super) fn ask(&self, says: impl FnOnce(u64) -> FromHelper) -> Asked {
            let id = {
                let mut last = self.last.lock().unwrap_or_else(PoisonError::into_inner);
                *last += 1;
                *last
            };
            let (waits, answer) = oneshot::channel();
            if let Some(all) = locked(&self.waiting).as_mut() {
                all.insert(id, waits);
            }
            self.says.send(says(id)).ok();
            let (says, waiting) = (self.says.clone(), self.waiting.clone());
            Asked {
                id,
                answer,
                says,
                waiting,
            }
        }
    }

    impl Asked {
        /// The answer, or nothing when Strander went.
        pub(super) async fn wait(mut self) -> Option<FromStrander> {
            (&mut self.answer).await.ok()
        }
    }

    impl Drop for Asked {
        fn drop(&mut self) {
            let waits = locked(&self.waiting)
                .as_mut()
                .and_then(|all| all.remove(&self.id));
            if waits.is_some() {
                self.says.send(FromHelper::Cancel { id: self.id }).ok();
            }
        }
    }

    fn locked(waiting: &Waiting) -> MutexGuard<'_, Waiters> {
        waiting.lock().unwrap_or_else(PoisonError::into_inner)
    }
}
