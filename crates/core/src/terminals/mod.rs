//! The terminals of the windows. Each one runs the person's own shell on a terminal device of the system.
//!
//! What starts is decided here alone: the shell of the person's account, in their home folder or in that of a codebase
//! that they linked. Nobody who asks for a terminal can name a program or a variable. What a person types and what a program answers is never logged.

mod output;
mod program_name;
mod shell;

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};

use serde::{Deserialize, Deserializer};

use crate::foundation::values::Id;
use shell::Shell;

/// The most terminals that are open at once.
const MOST: usize = 20;

/// The most columns or rows a terminal has.
const LARGEST: u16 = 1_000;

/// How many columns or rows a terminal has: at least one, and at most 1,000.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Cells(u16);

impl<'de> Deserialize<'de> for Cells {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let cells = u16::deserialize(deserializer)?;
        if (1..=LARGEST).contains(&cells) {
            Ok(Self(cells))
        } else {
            Err(serde::de::Error::custom(format!(
                "a terminal has 1 to {LARGEST} columns and rows"
            )))
        }
    }
}

/// How much text fits on a terminal.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Size {
    pub columns: Cells,
    pub rows: Cells,
}

/// Why a terminal did not do what was asked.
#[derive(Debug, thiserror::Error)]
pub enum TerminalError {
    #[error("The terminal is not open.")]
    NotFound,
    #[error("There are {MOST} terminals open, which is the most.")]
    TooMany,
    #[error("The terminal failed: {0}")]
    System(String),
}

/// Every terminal that is open.
pub struct Terminals {
    folder: PathBuf,
    has_locale: bool,
    open: Mutex<HashMap<Id, Open>>,
}

struct Open {
    /// The window that shows it.
    window: String,
    shell: Arc<Shell>,
}

impl Terminals {
    /// No terminal yet. Each one starts in `folder`, unless it is opened in another one. `has_locale` tells whether the app was started with a language, as
    /// it is from another terminal and not from the Finder: without one a shell takes every letter beyond ASCII apart.
    pub fn new(folder: &Path, has_locale: bool) -> Self {
        Self {
            folder: folder.to_path_buf(),
            has_locale,
            open: Mutex::default(),
        }
    }

    /// Starts the person's shell on a new terminal of a window, in `folder` when there is one. One that has the id already stays as it
    /// is.
    ///
    /// # Errors
    ///
    /// Fails when there are too many, and when the system starts no shell.
    pub async fn open(
        self: &Arc<Self>,
        id: Id,
        window: &str,
        size: Size,
        folder: Option<PathBuf>,
    ) -> Result<(), TerminalError> {
        let terminals = Arc::clone(self);
        let window = window.to_owned();
        blocking(move || {
            // Held until the shell runs, so that two calls never start two for one id, nor one too many.
            let mut open = terminals.lock();
            if open.contains_key(&id) {
                return Ok(());
            }
            if open.len() >= MOST {
                return Err(TerminalError::TooMany);
            }
            // A codebase can be on a disk that is not connected.
            let folder = folder.filter(|folder| folder.is_dir());
            let folder = folder.as_ref().unwrap_or(&terminals.folder);
            let shell = Shell::start(folder, terminals.has_locale, size)?;
            open.insert(id, Open { window, shell });
            log::info!("The terminal {id} opened");
            Ok(())
        })
        .await
    }

    /// What the terminal wrote since the last call, as bytes that can end inside a letter. Waits until there is something.
    /// Nothing means that the shell has ended, and the terminal is closed then.
    ///
    /// # Errors
    ///
    /// Fails when the terminal is not open.
    pub async fn read(&self, id: Id) -> Result<Vec<u8>, TerminalError> {
        let bytes = self.find(id)?.read().await;
        if bytes.is_empty() && self.lock().remove(&id).is_some() {
            log::info!("The terminal {id} ended");
        }
        Ok(bytes)
    }

    /// Types `text` into the terminal. Two calls at the same time can come in either order, so a caller waits for the
    /// first.
    ///
    /// # Errors
    ///
    /// Fails when the terminal is not open, or its shell has just ended.
    pub async fn write(&self, id: Id, text: String) -> Result<(), TerminalError> {
        let shell = self.find(id)?;
        blocking(move || shell.write(text.as_bytes())).await
    }

    /// Tells the terminal's programs how much text fits.
    ///
    /// # Errors
    ///
    /// Fails when the terminal is not open.
    pub async fn resize(&self, id: Id, size: Size) -> Result<(), TerminalError> {
        let shell = self.find(id)?;
        blocking(move || shell.resize(size)).await
    }

    /// Whether a program runs in the terminal's shell, which would end with it. No terminal runs none.
    ///
    /// # Errors
    ///
    /// Fails only when the app is ending.
    pub async fn is_busy(&self, id: Id) -> Result<bool, TerminalError> {
        let Ok(shell) = self.find(id) else {
            return Ok(false);
        };
        blocking(move || Ok(shell.is_busy())).await
    }

    /// The programs that run in the shells of the terminals, by their names, and would end with them. One whose name the system
    /// does not tell is nothing.
    pub fn running(&self) -> Vec<Option<String>> {
        let open = self.lock();
        let running = open.values().filter(|open| open.shell.is_busy());
        let mut names: Vec<_> = running.map(|open| open.shell.program()).collect();
        names.sort();
        names
    }

    /// Ends the terminal's shell, and what runs in it. A terminal that is not open is closed already.
    pub fn close(&self, id: Id) {
        if let Some(open) = self.lock().remove(&id) {
            open.shell.end();
            log::info!("The terminal {id} was closed");
        }
    }

    /// Ends every terminal of a window, whose page goes: the one that follows it does not know them.
    pub fn close_all_of(&self, window: &str) {
        for (_, open) in self.lock().extract_if(|_, open| open.window == window) {
            open.shell.end();
        }
    }

    fn find(&self, id: Id) -> Result<Arc<Shell>, TerminalError> {
        let shell = self.lock().get(&id).map(|open| Arc::clone(&open.shell));
        shell.ok_or(TerminalError::NotFound)
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<Id, Open>> {
        self.open.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Runs what waits for the system on a thread that may wait.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, TerminalError> + Send + 'static,
) -> Result<T, TerminalError> {
    tokio::task::spawn_blocking(work)
        .await
        .map_err(|error| TerminalError::System(error.to_string()))?
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_take_a_size_that_a_window_can_have() {
        for cells in [1, 80, 1_000] {
            assert_eq!(from_value::<Cells>(json!(cells)).unwrap(), Cells(cells));
        }
        for other in [json!(0), json!(1_001), json!(-1), json!("80"), json!(1.5)] {
            assert!(from_value::<Cells>(other.clone()).is_err(), "{other}");
        }
    }
}
