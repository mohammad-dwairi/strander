//! The size and the place of each window, which Tauri's window-state plugin keeps from one launch to the next.

use std::path::{Path, PathBuf};

use strander_core::foundation::config::Environment;
use tauri::Runtime;
use tauri::plugin::TauriPlugin;
use tauri_plugin_window_state::{Builder, DEFAULT_FILENAME, StateFlags};

/// The plugin. It reads its file at launch, places the window as soon as it is created, and writes the file when the app
/// quits.
///
/// It keeps everything but whether the window is visible. While the person hides the app, macOS says that its windows
/// are not, and a window restored as hidden after a quit from there would never show.
pub(crate) fn plugin<R: Runtime>(environment: &Environment) -> TauriPlugin<R> {
    Builder::new()
        .with_filename(file(environment).to_string_lossy())
        .with_state_flags(StateFlags::all() - StateFlags::VISIBLE)
        .build()
}

/// The plugin's file, relative to the app's own folder, where the plugin looks for it: in the folder of the launch's
/// profile, so that two installations on one Mac do not share it.
fn file(environment: &Environment) -> PathBuf {
    environment
        .data_folder(Path::new(""))
        .join(DEFAULT_FILENAME)
}
