//! The text of a file, read and written with what the file has beside it: its line ends, its byte order mark and its rights.

mod file;

use serde::Serialize;
use ts_rs::TS;

use super::Code;
use super::failure::CodeError;
use super::place::resolve;
use crate::foundation::values::Way;
pub(super) use file::listed_bytes;
pub(in crate::code) use file::plain_text;
pub use file::{FileText, Stamp};

/// The largest file that is opened, in bytes: a larger one was hardly written by hand. The page says it as "2 MB".
pub const LARGEST_FILE: u64 = 2 * 1024 * 1024;

/// A file of a codebase, as it was read.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CodeFile {
    pub text: String,
    /// What tells this state of the file from any other. A change names the one that it was made on.
    #[ts(type = "string")]
    pub stamp: Stamp,
    /// Whether it can be written: not when the system forbids it, nor when it has more than one kind of line end, of which
    /// all but one would be lost.
    pub can_write: bool,
}

impl Code {
    /// The file at `way`, or nothing when its stamp still is `known`.
    ///
    /// # Errors
    ///
    /// Fails when there is no such file in the codebase, when it is too large or is no text, and when it cannot be read.
    pub async fn read(
        &self,
        way: Way,
        known: Option<Stamp>,
    ) -> Result<Option<CodeFile>, CodeError> {
        self.on_disk(move |root| {
            let file = file::read(&resolve(root, &way)?)?;
            Ok(Some(file).filter(|file| Some(&file.stamp) != known.as_ref()))
        })
        .await
    }

    /// Replaces the text of the file at `way`, when its stamp still is `stamp`, and gives its new stamp. A failure leaves
    /// the file as it was.
    ///
    /// # Errors
    ///
    /// Fails as [`Code::read`] does, when the file was changed since, and when it cannot be written.
    pub async fn write(&self, way: Way, stamp: Stamp, text: FileText) -> Result<Stamp, CodeError> {
        self.on_disk(move |root| file::write(&resolve(root, &way)?, &stamp, &text))
            .await
    }
}
