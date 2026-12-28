//! The dialog of the system in which the person chooses a folder. A folder of theirs is reached in no other way: the page
//! can ask for the dialog, and learns what was chosen only once it is linked.

use std::path::{Path, PathBuf};

use strander_core::records::{CodebaseFolder, RecordError};
use tauri::{AppHandle, Runtime};

use crate::dialog::{self, Choice};

/// Asks the person for a folder, and refuses the ones that no codebase can be.
pub struct FolderChoice {
    ask: Box<dyn Fn() -> Choice<Option<PathBuf>> + Send + Sync>,
    home: PathBuf,
    /// The folders that Strander keeps its own files in.
    own: Vec<PathBuf>,
    /// Held while a dialog is open.
    is_open: tauri::async_runtime::Mutex<()>,
}

impl FolderChoice {
    /// Asks with `ask`.
    pub fn new(
        home: PathBuf,
        own: Vec<PathBuf>,
        ask: impl Fn() -> Choice<Option<PathBuf>> + Send + Sync + 'static,
    ) -> Self {
        Self {
            ask: Box::new(ask),
            home,
            own,
            is_open: Default::default(),
        }
    }

    /// Asks with the system's dialog, on the window that the person is in.
    pub fn of_system<R: Runtime>(home: PathBuf, own: Vec<PathBuf>, app: &AppHandle<R>) -> Self {
        let app = app.clone();
        Self::new(home, own, move || Box::pin(ask(app.clone())))
    }

    /// The folder that the person chooses, or nothing when they choose none. While one dialog is open there is no other.
    ///
    /// # Errors
    ///
    /// Fails when the folder cannot be a codebase.
    pub async fn choose(&self) -> Result<Option<CodebaseFolder>, RecordError> {
        let Ok(_open) = self.is_open.try_lock() else {
            return Ok(None);
        };
        let Some(folder) = (self.ask)().await else {
            return Ok(None);
        };
        self.check(&folder).map(Some)
    }

    /// The folder at `path`, unless no codebase can be there.
    ///
    /// # Errors
    ///
    /// Fails when the folder cannot be a codebase.
    pub fn check(&self, path: &Path) -> Result<CodebaseFolder, RecordError> {
        let own: Vec<&Path> = self.own.iter().map(PathBuf::as_path).collect();
        CodebaseFolder::choose(path, &self.home, &own)
    }
}

async fn ask<R: Runtime>(app: AppHandle<R>) -> Option<PathBuf> {
    // No test can press a button of the system's dialog, so the build that they drive answers for it.
    if cfg!(feature = "e2e") {
        return Some("/tmp/strander-e2e-codebase".into());
    }
    let folder = dialog::ask(app, |dialog| dialog.pick_folder()).await;
    folder.as_ref().map(dialog::path_of)
}
