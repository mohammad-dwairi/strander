//! The files of a codebase: a folder with code that a person linked to a project. [`Code`] lists, reads, writes,
//! creates,
//! renames and searches them.
//!
//! Whoever asks names a file by its way from the folder of the codebase, and nothing outside that folder can be reached: a
//! way never goes up, and a link in the folder that leads out of it is refused. Neither can Git's own folder, because what
//! stands in there can start programs.
//!
//! Only text in UTF-8 is read. It is given with `\n` as its line end, and is written back with the line end and the byte
//! order mark that the file has.

mod create;
mod file;
mod rename;
mod search;
mod way;

use std::io;
use std::path::{Path, PathBuf};

use serde::Serialize;
use tokio::task;
use ts_rs::TS;

pub(crate) use file::plain_text;
pub use file::{FileText, Stamp};
pub use search::{
    FoundFile, FoundFiles, FoundLine, FoundLines, MOST_FOUND_FILES, MOST_FOUND_LINES, Marked,
    Sought,
};
pub use way::Way;
pub(crate) use way::is_of_git;

/// The largest file that is opened, in bytes: a larger one was hardly written by hand. The page says it as "2 MB".
pub const LARGEST_FILE: u64 = 2 * 1024 * 1024;
/// The most files and folders that are listed of one folder.
pub const MOST_ENTRIES: usize = 5_000;
/// The file in which the Finder keeps how it shows a folder.
const OF_FINDER: &str = ".DS_Store";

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
    /// Its name. A folder with nothing but another folder in it is one entry with that one, so this is the way to the last
    /// of them, such as `com/acme/shop`.
    pub name: String,
    pub is_folder: bool,
    /// Whether it is a package of Java, Kotlin, Scala or Groovy, which their people write as `com.acme.shop`.
    pub is_package: bool,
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
                let entries = resolve(root, &way).and_then(|folder| entries(&folder, &way));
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

    /// Creates an empty file at `way`, or a folder, with the folders on the way to it that are not there. Nothing that is
    /// there is changed, and a failure leaves nothing behind.
    ///
    /// # Errors
    ///
    /// Fails when something is there already, when `way` leads out of the codebase, and when it cannot be written there.
    pub async fn create(&self, way: Way, is_folder: bool) -> Result<(), CodeError> {
        self.on_disk(move |root| create::create(root, &way, is_folder))
            .await
    }

    /// Gives the file or the folder at `way` the name `name`, where it is. It never takes the place of another one. A link
    /// is renamed itself, and not what it leads to.
    ///
    /// # Errors
    ///
    /// Fails when it is not there or cannot be renamed, when `name` is more than a name, and when something has it already.
    pub async fn rename(&self, way: Way, name: Way) -> Result<(), CodeError> {
        self.on_disk(move |root| rename::rename(&entry(root, &way)?, &name))
            .await
    }

    /// Where the file or the folder at `way` is on this Mac, for the Trash. A link is that link, and not what it leads to.
    ///
    /// # Errors
    ///
    /// Fails when it is not in the codebase, and for the codebase itself.
    pub async fn place_of_entry(&self, way: Way) -> Result<PathBuf, CodeError> {
        self.on_disk(move |root| entry(root, &way)).await
    }

    /// Whether each of `files` is there. One that is no way in the codebase is not, such as one that a text made up.
    ///
    /// # Errors
    ///
    /// Fails when the folder of the codebase is not there.
    pub async fn are_there(&self, files: Vec<String>) -> Result<Vec<bool>, CodeError> {
        self.on_disk(move |root| {
            let is_there = |file: &String| {
                Way::parse(file)
                    .ok()
                    .and_then(|way| resolve(root, &way).ok())
                    .is_some_and(|path| path.is_file())
            };
            Ok(files.iter().map(is_there).collect())
        })
        .await
    }

    /// Where the file at `way` is on this Mac, for another app of the person.
    ///
    /// # Errors
    ///
    /// Fails when there is no such file in the codebase.
    pub async fn place_of(&self, way: Way) -> Result<PathBuf, CodeError> {
        self.on_disk(move |root| {
            let path = resolve(root, &way)?;
            if path.is_file() {
                Ok(path)
            } else {
                Err(CodeError::NotFound)
            }
        })
        .await
    }

    /// The files whose names fit to `sought`, the best ones first.
    ///
    /// # Errors
    ///
    /// Fails when the folder of the codebase is not there.
    pub async fn find_files(&self, sought: Sought) -> Result<FoundFiles, CodeError> {
        self.on_disk(move |root| Ok(search::files(root, &sought)))
            .await
    }

    /// The lines of the files that have `sought` in them, without telling capitals apart. Only a file that can be opened
    /// is looked through.
    ///
    /// # Errors
    ///
    /// Fails when the folder of the codebase is not there.
    pub async fn find_lines(&self, sought: Sought) -> Result<FoundLines, CodeError> {
        self.on_disk(move |root| search::lines(root, &sought)).await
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

/// Where the file or the folder at `way` is itself. The links before it are followed, and it can be one.
fn entry(root: &Path, way: &Way) -> Result<PathBuf, CodeError> {
    let (folder, name) = way.as_str().rsplit_once('/').unwrap_or(("", way.as_str()));
    if name.is_empty() {
        return Err(CodeError::Outside);
    }
    let folder = Way::parse(folder).map_err(|_| CodeError::Outside)?;
    let path = resolve(root, &folder)?.join(name);
    path.symlink_metadata()?;
    Ok(path)
}

/// What is in `folder`, to which `way` leads, but for what nobody wants to see there, and whether there is more.
fn entries(folder: &Path, way: &Way) -> Result<(Vec<CodeEntry>, bool), CodeError> {
    let mut found = Vec::new();
    let mut is_cut = false;
    for entry in folder.read_dir()? {
        let entry = entry?;
        // The page cannot name a file whose name is no text.
        let Ok(name) = entry.file_name().into_string() else {
            continue;
        };
        if is_of_git(&name) || name == OF_FINDER {
            continue;
        }
        if found.len() == MOST_ENTRIES {
            is_cut = true;
            break;
        }
        let kind = entry.file_type()?;
        let is_folder = kind.is_dir() || (kind.is_symlink() && entry.path().is_dir());
        found.push((name, is_folder, kind.is_dir()));
    }
    found
        .sort_by_cached_key(|(name, is_folder, _)| (!is_folder, name.to_lowercase(), name.clone()));

    let mut steps: Vec<_> = way.as_str().split('/').map(str::to_owned).collect();
    let is_in_sources = (1..=steps.len()).any(|end| has_packages(&steps[..end]));
    let entries = found.into_iter().map(|(name, is_folder, is_own)| {
        let is_package = is_folder && is_in_sources;
        // What a link leads to is shown once the person opens it.
        let name = if is_own {
            let above = steps.len();
            steps.push(name);
            follow(folder, &mut steps, above);
            steps.split_off(above).join("/")
        } else {
            name
        };
        CodeEntry {
            name,
            is_folder,
            is_package,
        }
    });
    Ok((entries.collect(), is_cut))
}

/// Adds to `steps`, of which those from `above` on lead from `folder` to one in it, the folders that follow while each has
/// nothing but the next one in it.
fn follow(folder: &Path, steps: &mut Vec<String>, above: usize) {
    let mut path = folder.join(&steps[above]);
    // The folder that packages are in stays one of its own.
    while !has_packages(steps)
        && let Some(next) = only_folder(&path)
    {
        path.push(&next);
        steps.push(next);
    }
}

/// The folder in `folder` when there is nothing else, not even Git's own.
fn only_folder(folder: &Path) -> Option<String> {
    let mut only = None;
    for entry in folder.read_dir().ok()? {
        let entry = entry.ok()?;
        if entry.file_name() == OF_FINDER {
            continue;
        }
        if only.is_some() || !entry.file_type().ok()?.is_dir() {
            return None;
        }
        only = Some(entry.file_name().into_string().ok()?);
    }
    only.filter(|name| !is_of_git(name))
}

/// Whether the folders in the one at `steps` are packages, as Maven and Gradle lay them out: `src/main/java`.
fn has_packages(steps: &[String]) -> bool {
    matches!(steps, [.., src, _, language] if src == "src"
        && matches!(language.as_str(), "java" | "kotlin" | "scala" | "groovy"))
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
    #[error("Something of that name is there already.")]
    Exists,
    #[error("The disk takes no such name.")]
    BadName,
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
            io::ErrorKind::AlreadyExists => Self::Exists,
            io::ErrorKind::InvalidFilename => Self::BadName,
            _ => Self::System(error.to_string()),
        }
    }
}
