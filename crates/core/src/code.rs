//! The files of a codebase: a folder with code that a person linked to a project. [`Code`] lists, reads and writes them.
//!
//! Whoever asks names a file by its way from the folder of the codebase, and nothing outside that folder can be reached: a
//! way never goes up, and a link in the folder that leads out of it is refused. Neither can Git's own folder, because what
//! stands in there can start programs.
//!
//! Only text in UTF-8 is read. It is given with `\n` as its line end, and is written back with the line end and the byte
//! order mark that the file has.

mod file;
mod way;

use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tokio::task;
use ts_rs::TS;

pub use file::{FileText, Stamp};
pub use way::Way;
pub(crate) use way::is_of_git;

/// The largest file that is opened, in bytes: a larger one was hardly written by hand. The page says it as "2 MB".
pub const LARGEST_FILE: u64 = 2 * 1024 * 1024;
/// The most files and folders that are listed of one folder.
pub const MOST_ENTRIES: usize = 5_000;

/// The folder of a codebase on this Mac.
#[derive(Debug, Clone)]
pub struct Code(PathBuf);

/// What is in one folder of a codebase.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CodeFolder {
    /// The folder's way, which is empty for the codebase itself.
    #[ts(type = "string")]
    pub path: Way,
    /// The folders first, and each of the two by name.
    pub entries: Vec<CodeEntry>,
    /// Whether there are more than are listed.
    pub is_cut: bool,
}

/// A file or a folder of a codebase.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CodeEntry {
    pub name: String,
    pub is_folder: bool,
}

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
    /// The codebase in `folder`, which has to be the folder itself and no link to it.
    pub fn new(folder: &Path) -> Self {
        Self(folder.to_owned())
    }

    /// What is in each of `folders`. One that is gone, or that is no folder any more, is left out.
    ///
    /// # Errors
    ///
    /// Fails when the folder of the codebase is not there.
    pub async fn list(&self, folders: Vec<Way>) -> Result<Vec<CodeFolder>, CodeError> {
        self.on_disk(move |root| {
            let listed = folders.into_iter().filter_map(|way| {
                let entries = resolve(root, &way).and_then(|folder| entries(&folder));
                match entries {
                    Ok((entries, is_cut)) => Some(CodeFolder {
                        path: way,
                        entries,
                        is_cut,
                    }),
                    Err(error) => {
                        if let CodeError::System(cause) = error {
                            log::warn!("A folder of a codebase could not be listed: {cause}");
                        }
                        None
                    }
                }
            });
            Ok(listed.collect())
        })
        .await
    }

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

/// Where `way` leads to, with every link on it followed.
fn resolve(root: &Path, way: &Way) -> Result<PathBuf, CodeError> {
    let path = root.join(way.as_str()).canonicalize()?;
    let within = path.strip_prefix(root).map_err(|_| CodeError::Outside)?;
    // Here once more: the disk of a Mac takes `.GIT` for `.git`, and a link can lead there too.
    if (within.iter()).any(|part| part.to_str().is_none_or(is_of_git)) {
        return Err(CodeError::Outside);
    }
    Ok(path)
}

/// What is in `folder`, but for what nobody wants to see there, and whether there is more.
fn entries(folder: &Path) -> Result<(Vec<CodeEntry>, bool), CodeError> {
    let mut entries = Vec::new();
    for entry in folder.read_dir()? {
        let entry = entry?;
        // The page cannot name a file whose name is no text.
        let Ok(name) = entry.file_name().into_string() else {
            continue;
        };
        if is_of_git(&name) || name == ".DS_Store" {
            continue;
        }
        if entries.len() == MOST_ENTRIES {
            return Ok((sorted(entries), true));
        }
        let kind = entry.file_type()?;
        let is_folder = kind.is_dir() || (kind.is_symlink() && entry.path().is_dir());
        entries.push(CodeEntry { name, is_folder });
    }
    Ok((sorted(entries), false))
}

fn sorted(mut entries: Vec<CodeEntry>) -> Vec<CodeEntry> {
    entries.sort_by_cached_key(|CodeEntry { name, is_folder }| {
        (!is_folder, name.to_lowercase(), name.clone())
    });
    entries
}

/// Why something could not be done with the files of a codebase. None of them says what stands in a file.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum CodeError {
    #[error("The folder of the codebase is not there.")]
    CodebaseMissing,
    #[error("The file does not exist.")]
    NotFound,
    #[error("The file is not in the codebase.")]
    Outside,
    #[error("The file is no text.")]
    NoText,
    #[error("The file is larger than {LARGEST_FILE} bytes.")]
    TooLarge,
    #[error("The file cannot be written.")]
    ReadOnly,
    #[error("The system does not let Strander at the file.")]
    NotAllowed,
    #[error("The file was changed since it was read.")]
    Changed,
    #[error("The files of the codebase could not be read or written: {0}")]
    System(String),
}

impl From<io::Error> for CodeError {
    fn from(error: io::Error) -> Self {
        match error.kind() {
            io::ErrorKind::NotFound | io::ErrorKind::NotADirectory => Self::NotFound,
            io::ErrorKind::PermissionDenied | io::ErrorKind::ReadOnlyFilesystem => Self::NotAllowed,
            _ => Self::System(error.to_string()),
        }
    }
}
