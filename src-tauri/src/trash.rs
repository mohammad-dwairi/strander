//! The Trash of the Mac, into which a file of a codebase goes that the person deletes. Strander never deletes one for good, and
//! never empties it.

use std::io;
use std::path::{Path, PathBuf};

use tauri::async_runtime::spawn_blocking;

/// The Trash, or whatever stands for it in a test.
pub struct Trash(fn(&Path) -> io::Result<()>);

impl Trash {
    /// Moves a file or a folder away with `take`.
    pub fn new(take: fn(&Path) -> io::Result<()>) -> Self {
        Self(take)
    }

    pub fn of_system() -> Self {
        // The tests of the built app put nothing into the Trash of whoever runs them.
        Self(if cfg!(feature = "e2e") {
            set_aside
        } else {
            take
        })
    }

    /// Moves a file or a folder to the Trash, whole. A failure leaves it where it is.
    ///
    /// # Errors
    ///
    /// Fails when the system does not take it, such as on a disk without a Trash.
    pub async fn take(&self, path: PathBuf) -> io::Result<()> {
        let take = self.0;
        spawn_blocking(move || take(&path))
            .await
            .map_err(io::Error::other)?
    }
}

/// A link goes itself, and not what it leads to. No program is started for it.
#[cfg(target_os = "macos")]
fn take(path: &Path) -> io::Result<()> {
    use objc2_foundation::{NSFileManager, NSString, NSURL};

    let path = path
        .to_str()
        .ok_or_else(|| io::Error::from(io::ErrorKind::InvalidFilename))?;
    let place = NSURL::fileURLWithPath(&NSString::from_str(path));
    NSFileManager::defaultManager()
        .trashItemAtURL_resultingItemURL_error(&place, None)
        // Its words name the file, which is nothing for the log.
        .map_err(|error| io::Error::other(format!("the Trash refused it with {}", error.code())))
}

#[cfg(not(target_os = "macos"))]
fn take(_: &Path) -> io::Result<()> {
    Err(io::ErrorKind::Unsupported.into())
}

/// Where the build that the tests drive puts what is deleted.
fn set_aside(path: &Path) -> io::Result<()> {
    let trash = Path::new("/tmp/strander-e2e-trash");
    std::fs::create_dir_all(trash)?;
    let name = path.file_name().ok_or(io::ErrorKind::InvalidInput)?;
    std::fs::rename(path, trash.join(name))
}
