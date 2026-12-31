//! The dialog of the system in which the person chooses a folder. A folder of theirs is reached in no other way: the page
//! can ask for the dialog, and learns what was chosen only once it is linked.

use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use strander_core::foundation::values::Id;
use strander_core::records::{FolderOnMac, RecordError};
use tauri::{AppHandle, Runtime};

use super::{Choice, ask, path_of};

/// Asks the person for a folder, and refuses the ones that cannot be linked.
pub struct FolderChoice {
    ask: Box<dyn Fn() -> Choice<Option<PathBuf>> + Send + Sync>,
    home: PathBuf,
    /// The folders that Strander keeps its own files in.
    own: Vec<PathBuf>,
    /// Held while a dialog is open.
    is_open: tauri::async_runtime::Mutex<()>,
    /// The folder that was chosen last for a record of that id, while the person says what to link it as.
    held: Mutex<Option<(Id, FolderOnMac)>>,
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
            held: Default::default(),
        }
    }

    /// Asks with the system's dialog, on the window that the person is in.
    pub fn of_system<R: Runtime>(home: PathBuf, own: Vec<PathBuf>, app: &AppHandle<R>) -> Self {
        let app = app.clone();
        Self::new(home, own, move || {
            let chosen = ask(app.clone(), |dialog| dialog.pick_folder());
            Box::pin(async { chosen.await.as_ref().map(path_of) })
        })
    }

    /// The folder that the person chooses, or nothing when they choose none. While one dialog is open there is no other.
    ///
    /// # Errors
    ///
    /// Fails when the folder cannot be linked.
    pub async fn choose(&self) -> Result<Option<FolderOnMac>, RecordError> {
        let Ok(_open) = self.is_open.try_lock() else {
            return Ok(None);
        };
        let Some(folder) = (self.ask)().await else {
            return Ok(None);
        };
        self.check(&folder).map(Some)
    }

    /// Keeps a chosen folder until the person says what to link it as. One that waited before is forgotten.
    pub fn hold(&self, id: Id, folder: FolderOnMac) {
        *self.held.lock().unwrap_or_else(PoisonError::into_inner) = Some((id, folder));
    }

    /// The folder that the person chose for `id` and that waits, once.
    pub fn held(&self, id: Id) -> Option<FolderOnMac> {
        let mut held = self.held.lock().unwrap_or_else(PoisonError::into_inner);
        held.take_if(|(of, _)| *of == id).map(|(_, folder)| folder)
    }

    /// The folder at `path`, unless it cannot be linked.
    ///
    /// # Errors
    ///
    /// Fails when the folder cannot be linked.
    pub fn check(&self, path: &Path) -> Result<FolderOnMac, RecordError> {
        let own: Vec<&Path> = self.own.iter().map(PathBuf::as_path).collect();
        FolderOnMac::choose(path, &self.home, &own)
    }
}
