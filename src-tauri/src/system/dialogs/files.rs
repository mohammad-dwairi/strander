//! The dialogs for files: which ones the person chooses to attach or to make a page of, and where a copy goes. The page can ask for
//! each, and never names a path.

use std::path::PathBuf;

use tauri::{AppHandle, Runtime};

use super::{Choice, ask, path_of};

/// What the person chooses a file for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Wanted {
    /// To attach them, as many as they like.
    Attachments,
    /// To make a page of it: one file of HTML.
    Page,
}

/// The dialogs for files, one at a time.
pub struct Files {
    ask: Box<dyn Fn(Wanted) -> Choice<Vec<PathBuf>> + Send + Sync>,
    ask_where: Box<dyn Fn(String) -> Choice<Option<PathBuf>> + Send + Sync>,
    /// Held while a dialog is open.
    is_open: tauri::async_runtime::Mutex<()>,
}

impl Files {
    /// Asks with `ask`, which is told what for, and `ask_where`, which is given a name.
    pub fn new(
        ask: impl Fn(Wanted) -> Choice<Vec<PathBuf>> + Send + Sync + 'static,
        ask_where: impl Fn(String) -> Choice<Option<PathBuf>> + Send + Sync + 'static,
    ) -> Self {
        Self {
            ask: Box::new(ask),
            ask_where: Box::new(ask_where),
            is_open: Default::default(),
        }
    }

    /// Asks with the system's dialogs, on the window that the person is in.
    pub fn of_system<R: Runtime>(app: &AppHandle<R>) -> Self {
        let (first, second) = (app.clone(), app.clone());
        Self::new(
            move |wanted| {
                let chosen = ask(first.clone(), move |dialog| async move {
                    match wanted {
                        Wanted::Attachments => dialog.pick_files().await,
                        Wanted::Page => {
                            let dialog = dialog.add_filter("HTML", &["html", "htm"]);
                            dialog.pick_file().await.map(|file| vec![file])
                        }
                    }
                });
                Box::pin(async {
                    let files = chosen.await.unwrap_or_default();
                    files.iter().map(path_of).collect()
                })
            },
            move |name| {
                let app = second.clone();
                let chosen = ask(app, |dialog| dialog.set_file_name(name).save_file());
                Box::pin(async { chosen.await.as_ref().map(path_of) })
            },
        )
    }

    /// The files that the person chooses for that, or none. While one dialog is open there is no other.
    pub async fn choose(&self, wanted: Wanted) -> Vec<PathBuf> {
        match self.is_open.try_lock() {
            Ok(_open) => (self.ask)(wanted).await,
            Err(_) => vec![],
        }
    }

    /// Where the person wants a file of that name, or nothing. The system asks them before one is replaced.
    pub async fn choose_place(&self, name: String) -> Option<PathBuf> {
        let _open = self.is_open.try_lock().ok()?;
        (self.ask_where)(name).await
    }
}
