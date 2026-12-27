//! The dialog of the system in which the person chooses a folder. A folder of theirs is reached in no other way: the page
//! can ask for the dialog, and learns what was chosen only once it is linked.

use std::path::{Path, PathBuf};
use std::pin::Pin;

use strander_core::records::{CodebaseFolder, RecordError};
use tauri::{AppHandle, Manager, Runtime};

/// What the person chooses, or nothing when they close the dialog.
type Choice = Pin<Box<dyn Future<Output = Option<PathBuf>> + Send>>;

/// Asks the person for a folder, and refuses the ones that no codebase can be.
pub struct FolderChoice {
    ask: Box<dyn Fn() -> Choice + Send + Sync>,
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
        ask: impl Fn() -> Choice + Send + Sync + 'static,
    ) -> Self {
        Self {
            ask: Box::new(ask),
            home,
            own,
            is_open: Default::default(),
        }
    }

    /// Asks with the system's dialog, on the main window.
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
        let own: Vec<&Path> = self.own.iter().map(PathBuf::as_path).collect();
        CodebaseFolder::choose(&folder, &self.home, &own).map(Some)
    }
}

async fn ask<R: Runtime>(app: AppHandle<R>) -> Option<PathBuf> {
    // No test can press a button of the system's dialog, so the build that they drive answers for it.
    if cfg!(feature = "e2e") {
        return Some("/tmp/strander-e2e-codebase".into());
    }
    let (sender, mut receiver) = tauri::async_runtime::channel(1);
    let on_main = app.clone();
    // macOS takes a dialog from the main thread alone.
    app.run_on_main_thread(move || {
        let mut dialog = rfd::AsyncFileDialog::new();
        if let Some(window) = on_main.get_webview_window(crate::window::MAIN) {
            dialog = dialog.set_parent(&window);
        }
        let chosen = dialog.pick_folder();
        tauri::async_runtime::spawn(async move {
            let folder = chosen.await.map(|folder| folder.path().to_owned());
            sender.send(folder).await.ok();
        });
    })
    .ok()?;
    receiver.recv().await.flatten()
}
