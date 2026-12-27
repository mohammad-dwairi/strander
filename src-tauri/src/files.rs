//! What Strander asks of the system for attached files: which ones the person chooses, where a copy goes, and the app that
//! shows one. The page can ask for each, and never names a path.

use std::io;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use tauri::{AppHandle, Runtime};

use crate::dialog::{self, Choice};

/// Where the build that the tests drive has its files.
const E2E: &str = "/tmp/strander-e2e-files";

/// The dialogs for files, one at a time, and the app for one.
pub struct Files {
    ask: Box<dyn Fn() -> Choice<Vec<PathBuf>> + Send + Sync>,
    ask_where: Box<dyn Fn(String) -> Choice<Option<PathBuf>> + Send + Sync>,
    open: fn(&Path) -> io::Result<bool>,
    /// Held while a dialog is open.
    is_open: tauri::async_runtime::Mutex<()>,
}

impl Files {
    /// Asks with `ask` and `ask_where`, which is given a name, and opens a file with `open`, which says whether an app took it.
    pub fn new(
        ask: impl Fn() -> Choice<Vec<PathBuf>> + Send + Sync + 'static,
        ask_where: impl Fn(String) -> Choice<Option<PathBuf>> + Send + Sync + 'static,
        open: fn(&Path) -> io::Result<bool>,
    ) -> Self {
        Self {
            ask: Box::new(ask),
            ask_where: Box::new(ask_where),
            open,
            is_open: Default::default(),
        }
    }

    /// Asks with the system's dialogs, on the main window, and opens a file as the Finder does.
    pub fn of_system<R: Runtime>(app: &AppHandle<R>) -> Self {
        // No test can press a button of the system's dialogs, so the build that they drive answers for them. What another
        // app would do is nothing that they see.
        if cfg!(feature = "e2e") {
            let at = |name: &str| Path::new(E2E).join(name);
            return Self::new(
                move || Box::pin(async move { vec![at("Offer.pdf"), at("run.command")] }),
                move |name| Box::pin(async move { Some(at("saved").join(name)) }),
                |file| Ok(file.is_file()),
            );
        }
        let (first, second) = (app.clone(), app.clone());
        Self::new(
            move || {
                let chosen = dialog::ask(first.clone(), |dialog| dialog.pick_files());
                Box::pin(async {
                    let files = chosen.await.unwrap_or_default();
                    files.iter().map(dialog::path_of).collect()
                })
            },
            move |name| {
                let app = second.clone();
                let chosen = dialog::ask(app, |dialog| dialog.set_file_name(name).save_file());
                Box::pin(async { chosen.await.as_ref().map(dialog::path_of) })
            },
            open,
        )
    }

    /// The files that the person chooses, or none. While one dialog is open there is no other.
    pub async fn choose(&self) -> Vec<PathBuf> {
        match self.is_open.try_lock() {
            Ok(_open) => (self.ask)().await,
            Err(_) => vec![],
        }
    }

    /// Where the person wants a file of that name, or nothing. The system asks them before one is replaced.
    pub async fn choose_place(&self, name: String) -> Option<PathBuf> {
        let _open = self.is_open.try_lock().ok()?;
        (self.ask_where)(name).await
    }

    /// Gives a file to the app that the person has for its kind, and says whether there is one.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub async fn open(&self, file: PathBuf) -> io::Result<bool> {
        let open = self.open;
        tauri::async_runtime::spawn_blocking(move || open(&file))
            .await
            .map_err(io::Error::other)?
    }
}

/// The one place that hands a file to another app. The path is Strander's own and starts at the root, so it is never taken for
/// an argument, and no shell reads it.
fn open(file: &Path) -> io::Result<bool> {
    let program = if cfg!(target_os = "macos") {
        "/usr/bin/open"
    } else {
        "xdg-open"
    };
    let status = Command::new(program)
        .arg(file)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()?;
    Ok(status.success())
}
