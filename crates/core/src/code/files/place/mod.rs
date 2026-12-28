//! Where a file or a folder of a codebase is on this Mac, for what is not done here.

use std::path::{Path, PathBuf};

use super::Code;
use super::failure::CodeError;
use crate::foundation::values::{Way, is_of_git};

impl Code {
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
}

/// Where `way` leads to, with every link on it followed.
pub(super) fn resolve(root: &Path, way: &Way) -> Result<PathBuf, CodeError> {
    let path = root.join(way.as_str()).canonicalize()?;
    let within = path.strip_prefix(root).map_err(|_| CodeError::Outside)?;
    // Here once more: the disk of a Mac takes `.GIT` for `.git`, and a link can lead there too.
    if (within.iter()).any(|part| part.to_str().is_none_or(is_of_git)) {
        return Err(CodeError::Outside);
    }
    Ok(path)
}

/// Where the file or the folder at `way` is itself. The links before it are followed, and it can be one.
pub(super) fn entry(root: &Path, way: &Way) -> Result<PathBuf, CodeError> {
    let (folder, name) = way.as_str().rsplit_once('/').unwrap_or(("", way.as_str()));
    if name.is_empty() {
        return Err(CodeError::Outside);
    }
    let folder = Way::parse(folder).map_err(|_| CodeError::Outside)?;
    let path = resolve(root, &folder)?.join(name);
    path.symlink_metadata()?;
    Ok(path)
}
