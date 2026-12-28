//! The app that a person has for the kind of a file.

use std::io;
use std::path::{Path, PathBuf};

use super::hand_over;

/// Opens a file in that app, or in whatever stands for it in a test.
pub struct FileOpener(fn(&Path) -> io::Result<bool>);

impl FileOpener {
    /// Opens a file with `open`, which says whether an app took it.
    pub fn new(open: fn(&Path) -> io::Result<bool>) -> Self {
        Self(open)
    }

    /// Opens it as the Finder does.
    pub fn of_system() -> Self {
        Self::new(|file| hand_over([file]))
    }

    /// Gives a file to the app that the person has for its kind, and says whether there is one.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub async fn open(&self, file: PathBuf) -> io::Result<bool> {
        let open = self.0;
        tauri::async_runtime::spawn_blocking(move || open(&file))
            .await
            .map_err(io::Error::other)?
    }
}
