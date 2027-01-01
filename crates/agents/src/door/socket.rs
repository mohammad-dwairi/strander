//! A socket in the data folder, which no other user of the Mac and
//! nobody on a network can open.

use std::fs::{self, Permissions};
use std::io::{Error, ErrorKind, Result};
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::Duration;

use nix::unistd::Uid;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::unix::{OwnedReadHalf, OwnedWriteHalf};
use tokio::net::{UnixListener, UnixStream};
use tokio::sync::{Mutex, Semaphore};
use tokio::task::{JoinHandle, JoinSet};
use tokio::time::timeout;

use crate::access::app_name;
use crate::apps::Apps;
use crate::connection::Connection;
use crate::wire::{self, FromHelper, FromStrander};

/// The most connections at once, and the most calls of each that run at once: a whole team can come by one, and each that
/// asks the person waits.
const MOST_CONNECTIONS: usize = 64;
const MOST_CALLS: usize = 64;
const LONGEST_HELLO: Duration = Duration::from_secs(5);

/// Open until it is dropped, and with it every connection.
pub(crate) struct Door {
    task: JoinHandle<()>,
    socket: PathBuf,
}

impl Door {
    pub(crate) async fn open(apps: Apps) -> Result<Self> {
        let socket = wire::socket(apps.data_folder());
        if UnixStream::connect(&socket).await.is_ok() {
            // Another Strander has the same records open, and its apps are its own.
            return Err(Error::from(ErrorKind::AddrInUse));
        }
        fs::create_dir_all(apps.data_folder())?;
        // One that nobody answers was left by a Strander that did not end well.
        remove(&socket)?;
        let listener = UnixListener::bind(&socket)?;
        fs::set_permissions(&socket, Permissions::from_mode(0o600))?;
        let task = tokio::spawn(listen(listener, apps));
        Ok(Self { task, socket })
    }
}

impl Drop for Door {
    fn drop(&mut self) {
        self.task.abort();
        if let Err(error) = remove(&self.socket) {
            log::warn!("The socket of the apps could not be removed: {error}");
        }
    }
}

fn remove(socket: &Path) -> Result<()> {
    match fs::remove_file(socket) {
        Err(error) if error.kind() != ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

async fn listen(listener: UnixListener, apps: Apps) {
    // They end with this task.
    let mut connections = JoinSet::new();
    loop {
        match listener.accept().await {
            Ok((stream, _)) => {
                while connections.try_join_next().is_some() {}
                let is_own = (stream.peer_cred())
                    .is_ok_and(|other| other.uid() == Uid::effective().as_raw());
                if is_own && connections.len() < MOST_CONNECTIONS {
                    connections.spawn(serve(stream, apps.clone()));
                }
            }
            Err(error) => {
                log::warn!("An app could not connect: {error}");
                // Such as too many open files, which goes on for a while.
                tokio::time::sleep(Duration::from_secs(1)).await;
            }
        }
    }
}

/// Answers one helper until it goes, or says something that no helper says.
async fn serve(stream: UnixStream, apps: Apps) {
    let (reader, writer) = stream.into_split();
    let mut lines = Lines(BufReader::new(reader));
    let writer = Arc::new(Mutex::new(writer));
    let Ok(Some(FromHelper::Hello {
        version,
        app,
        patience,
    })) = timeout(LONGEST_HELLO, lines.next()).await
    else {
        return;
    };
    let connection: std::result::Result<_, &str> = match app_name(&app) {
        _ if version != wire::VERSION => {
            Err("Strander was updated since this app was started. Start the app again to use it.")
        }
        Some(name) => {
            let patience = Duration::from_secs(patience.into());
            Ok(Arc::new(Connection::new(apps, name, patience)))
        }
        None => Err("Strander lets no app in that has no name."),
    };
    let mut calls = JoinSet::new();
    let mut running = Vec::new();
    let room = Arc::new(Semaphore::new(MOST_CALLS));
    while let Some(line) = lines.next().await {
        while calls.try_join_next().is_some() {}
        running.retain(|(_, call): &(u64, tokio::task::AbortHandle)| !call.is_finished());
        match line {
            FromHelper::Call {
                id,
                action,
                arguments,
            } => {
                let (connection, writer) = (connection.clone(), writer.clone());
                let room = room.clone();
                let call = calls.spawn(async move {
                    let _room = room.acquire().await;
                    let (result, instructions) = match &connection {
                        Ok(connection) => {
                            let answer = connection.call(&action, arguments).await;
                            let result = answer.result.map_err(|refusal| refusal.0);
                            (result, answer.instructions)
                        }
                        Err(why) => (Err((*why).to_owned()), None),
                    };
                    let is_done = result.is_ok();
                    let text = result.unwrap_or_else(|why| why);
                    let says = FromStrander {
                        id,
                        is_done,
                        text,
                        instructions,
                    };
                    answer(&writer, &says).await;
                });
                running.push((id, call));
            }
            FromHelper::Begin { id, folder } => {
                let (connection, writer) = (connection.clone(), writer.clone());
                let room = room.clone();
                let call = calls.spawn(async move {
                    let _room = room.acquire().await;
                    let begins = match &connection {
                        Ok(connection) => connection.begin(&folder).await,
                        Err(_) => None,
                    };
                    let text = begins.and_then(|begins| serde_json::to_string(&begins).ok());
                    let (is_done, text) = (text.is_some(), text.unwrap_or_default());
                    let says = FromStrander {
                        id,
                        is_done,
                        text,
                        instructions: None,
                    };
                    answer(&writer, &says).await;
                });
                running.push((id, call));
            }
            FromHelper::Cancel { id } => {
                for (_, call) in running.iter().filter(|(one, _)| *one == id) {
                    call.abort();
                }
            }
            FromHelper::Hello { .. } => return,
        }
    }
}

async fn answer(writer: &Mutex<OwnedWriteHalf>, says: &FromStrander) {
    let Ok(mut line) = serde_json::to_vec(says) else {
        return;
    };
    line.push(b'\n');
    // A helper that went does not need it.
    writer.lock().await.write_all(&line).await.ok();
}

struct Lines(BufReader<OwnedReadHalf>);

impl Lines {
    /// The next line, or nothing at the end and for one that is no line of a helper.
    async fn next(&mut self) -> Option<FromHelper> {
        let mut line = Vec::new();
        let most = u64::try_from(wire::LONGEST).ok()?;
        (&mut self.0)
            .take(most)
            .read_until(b'\n', &mut line)
            .await
            .ok()?;
        serde_json::from_slice(&line).ok()
    }
}
