//! The files of a codebase: a folder with code that a person linked to a project. [`Code`] lists, reads, writes,
//! creates, renames and searches them.
//!
//! Whoever asks names a file by its way from the folder of the codebase, and nothing outside that folder can be reached: a
//! way never goes up, and a link in the folder that leads out of it is refused. Neither can Git's own folder, because what
//! stands in there can start programs.
//!
//! Only text in UTF-8 is read. It is given with `\n` as its line end, and is written back with the line end and the byte
//! order mark that the file has.

mod creating;
mod failure;
mod listing;
mod place;
mod renaming;
mod searching;
mod text;

use std::path::{Path, PathBuf};

use tokio::task;

pub use failure::CodeError;
pub use listing::{CodeEntry, CodeFolder, MOST_ENTRIES};
pub use searching::{
    FoundFile, FoundFiles, FoundLine, FoundLines, MOST_FOUND_FILES, MOST_FOUND_LINES, Marked,
    Sought,
};
pub(super) use text::plain_text;
pub use text::{CodeFile, FileText, LARGEST_FILE, Stamp};

/// The folder of a codebase on this Mac.
#[derive(Debug, Clone)]
pub struct Code(PathBuf);

impl Code {
    /// The codebase in `folder`, which has to be the folder itself and no link to it.
    pub fn new(folder: &Path) -> Self {
        Self(folder.to_owned())
    }

    /// Runs `work` on the blocking pool with the folder of the codebase, once it is sure that it still is that one.
    async fn on_disk<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Path) -> Result<T, CodeError> + Send + 'static,
    ) -> Result<T, CodeError> {
        let root = self.0.clone();
        task::spawn_blocking(move || {
            // A link that was put in its place would lead to a folder that nobody chose.
            let is_there = root.canonicalize().is_ok_and(|now| now == root) && root.is_dir();
            if is_there {
                work(&root)
            } else {
                Err(CodeError::CodebaseMissing)
            }
        })
        .await
        .map_err(|error| CodeError::System(error.to_string()))?
    }
}
