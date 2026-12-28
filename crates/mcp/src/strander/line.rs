//! The socket to the open Strander, and what goes over it.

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
