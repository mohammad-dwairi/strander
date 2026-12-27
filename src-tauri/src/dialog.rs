//! The dialogs of the system. In one of them a person chooses what Strander reaches of their files, and in no other way.

use std::path::PathBuf;
use std::pin::Pin;

use rfd::{AsyncFileDialog, FileHandle};
use tauri::{AppHandle, Manager, Runtime};

/// What the person chooses, once they do.
pub type Choice<T> = Pin<Box<dyn Future<Output = T> + Send>>;

/// Opens a dialog on the main window and waits for its answer, which is nothing when the person closes it.
pub async fn ask<R, T, F>(
    app: AppHandle<R>,
    open: impl FnOnce(AsyncFileDialog) -> F + Send + 'static,
) -> Option<T>
where
    R: Runtime,
    T: Send + 'static,
    F: Future<Output = Option<T>> + Send + 'static,
{
    let (sender, mut receiver) = tauri::async_runtime::channel(1);
    let on_main = app.clone();
    // macOS takes a dialog from the main thread alone.
    app.run_on_main_thread(move || {
        let mut dialog = AsyncFileDialog::new();
        if let Some(window) = on_main.get_webview_window(crate::window::MAIN) {
            dialog = dialog.set_parent(&window);
        }
        let chosen = open(dialog);
        tauri::async_runtime::spawn(async move {
            sender.send(chosen.await).await.ok();
        });
    })
    .ok()?;
    receiver.recv().await.flatten()
}

pub fn path_of(file: &FileHandle) -> PathBuf {
    file.path().to_owned()
}
