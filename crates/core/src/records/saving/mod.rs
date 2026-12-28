//! What leaves Strander as a file: where the person chose, and marked as one that came from elsewhere.

use std::fs::File;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::{fs, io};

use time::OffsetDateTime;

use super::Records;
use super::database::{Store, on_disk};
use crate::records::RecordError;

impl Records {
    /// Writes a copy of what is in Strander for others to where the person chose, in the place of the file that is there.
    ///
    /// # Errors
    ///
    /// Fails when the file cannot be written, and when it would be one of Strander's own.
    pub async fn save_file(&self, bytes: Vec<u8>, to: PathBuf) -> Result<(), RecordError> {
        self.on_disk(move |store| store.write_where_chosen(&mut bytes.as_slice(), &to))
            .await
    }
}

impl Store {
    /// Writes a file to where the person chose, in the place of the one that is there.
    pub(super) fn write_where_chosen(
        &self,
        from: &mut impl Read,
        to: &Path,
    ) -> Result<(), RecordError> {
        // Strander's own files are changed by nothing else, by a link to one of them neither.
        let own = self.data_folder.canonicalize().map_err(on_disk)?;
        let is_own = |path: &Path| path.canonicalize().is_ok_and(|path| path.starts_with(&own));
        if is_own(to) || to.parent().is_none_or(is_own) {
            return Err(RecordError::AttachmentNotSaved);
        }
        // Not by way of a file beside it: macOS allows Strander the one that the person chose, and asks about any other.
        let not_saved = |error: io::Error| {
            log::warn!("A file could not be saved: {error}");
            RecordError::AttachmentNotSaved
        };
        let file = File::create(to).map_err(not_saved)?;
        write_out(from, file, to).map_err(|error| {
            // A part of a file would pass for the whole one.
            fs::remove_file(to).ok();
            not_saved(error)
        })
    }
}

/// Writes a file that leaves Strander, and tells macOS that it came from elsewhere, as a browser does with a download: the
/// system and the apps are as careful with it then as they were before it was attached.
pub(super) fn write_out(from: &mut impl Read, mut file: File, to: &Path) -> io::Result<()> {
    io::copy(from, &mut file)?;
    if cfg!(target_os = "macos") {
        let now = OffsetDateTime::now_utc().unix_timestamp();
        let mark = format!("0081;{now:x};Strander;");
        // Some disks, such as one of a server, keep no such marks.
        if let Err(error) = xattr::set(to, "com.apple.quarantine", mark.as_bytes()) {
            log::warn!("A file could not be marked as one from elsewhere: {error}");
        }
    }
    Ok(())
}
