//! Another folder for what is there already, or a second one of it, also in another folder that is linked.

use std::fs::{self, Permissions};
use std::io;
use std::path::{Path, PathBuf};

use super::Code;
use super::failure::CodeError;
use super::place::{entry, resolve};
use super::renaming::rename_to_free;
use crate::foundation::values::{Way, is_of_git};

/// How many names are tried for a copy.
const MOST_COPIES: usize = 1_000;

/// What became of a file or a folder that is to be moved.
#[derive(Debug, PartialEq, Eq)]
pub enum Moved {
    /// It is there now, at this way.
    To(Way),
    /// It is where it was, because the other folder is on another disk. It can only be copied there.
    OnOtherDisk,
}

/// What a copy is called.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CopyName {
    /// As what it is made of, or nothing is copied.
    Same,
    /// The same where that is free, and otherwise as the Finder calls a copy.
    Free,
}

impl Code {
    /// Moves the file or the folder at `way` into the folder at `into` of `to`. It never takes the place of another one. Of a
    /// link it is that link, and not what it leads to.
    ///
    /// # Errors
    ///
    /// Fails when one of them is not there or cannot be written, when something there has its name already, and when a
    /// folder would go into itself.
    pub async fn move_to(&self, way: Way, to: &Self, into: Way) -> Result<Moved, CodeError> {
        let to = to.clone();
        self.on_disk(move |root| {
            let from = entry(root, &way)?;
            let folder = folder_for(&from, to.root()?, &into)?;
            let name = name_of(&way);
            let target = folder.join(name);
            // It is there already, so there is nothing to do.
            if from == target {
                return Ok(Moved::To(way_in(&into, name)?));
            }
            match rename_to_free(&from, &target) {
                Err(error) if error.kind() == io::ErrorKind::CrossesDevices => {
                    Ok(Moved::OnOtherDisk)
                }
                done => {
                    done?;
                    Ok(Moved::To(way_in(&into, name)?))
                }
            }
        })
        .await
    }

    /// Copies the file or the folder at `way` into the folder at `into` of `to`, and gives the way of the copy. It never takes
    /// the place of another one, and is there whole or not at all. A link in it stays a link, and is not followed.
    ///
    /// # Errors
    ///
    /// Fails as [`Code::move_to`] does, and for a folder that has Git's own folder in it, which nobody but Git writes.
    pub async fn copy_to(
        &self,
        way: Way,
        to: &Self,
        into: Way,
        name: CopyName,
    ) -> Result<Way, CodeError> {
        let to = to.clone();
        self.on_disk(move |root| {
            let from = entry(root, &way)?;
            let folder = folder_for(&from, to.root()?, &into)?;
            let name = copy(&from, &folder, name_of(&way), name)?;
            way_in(&into, &name)
        })
        .await
    }
}

fn name_of(way: &Way) -> &str {
    way.as_str().rsplit('/').next().unwrap_or_default()
}

fn way_in(folder: &Way, name: &str) -> Result<Way, CodeError> {
    let way = match folder.as_str() {
        "" => name.to_owned(),
        folder => format!("{folder}/{name}"),
    };
    Way::parse(&way).map_err(|_| CodeError::BadName)
}

/// Where the folder at `into` is, unless it is `from` or in it.
fn folder_for(from: &Path, root: &Path, into: &Way) -> Result<PathBuf, CodeError> {
    let folder = resolve(root, into)?;
    if !folder.is_dir() {
        return Err(CodeError::NotFound);
    }
    // The disk of a Mac takes other spellings of a name for the same one.
    let is_itself =
        (!from.is_symlink()) && (from.canonicalize()).is_ok_and(|from| folder.starts_with(from));
    if is_itself {
        return Err(CodeError::InItself);
    }
    Ok(folder)
}

/// Copies `from` into `folder` and gives the name of the copy, which gets it only once everything is copied.
fn copy(from: &Path, folder: &Path, name: &str, wanted: CopyName) -> Result<String, CodeError> {
    let is_folder = from.symlink_metadata()?.is_dir();
    if wanted == CopyName::Same && folder.join(name).symlink_metadata().is_ok() {
        return Err(CodeError::Exists);
    }
    let draft = tempfile::Builder::new()
        .prefix(".strander-copy-")
        .tempdir_in(folder)?;
    let whole = draft.path().join("copy");
    let folders = copy_entry(from, &whole, Path::new(""))?;
    let tries = match wanted {
        CopyName::Same => 1,
        CopyName::Free => MOST_COPIES,
    };
    for number in 0..tries {
        let name = copy_name(name, is_folder, number);
        let target = folder.join(&name);
        match rename_to_free(&whole, &target) {
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => {}
            done => {
                done?;
                // A folder that nobody may write could neither have been filled nor have been thrown away with the draft.
                for (way, rights) in folders {
                    fs::set_permissions(target.join(way), rights)?;
                }
                return Ok(name);
            }
        }
    }
    Err(CodeError::Exists)
}

/// Copies all but the rights of the folders, which it gives with the `way` of each from the first, what is in one
/// before it.
fn copy_entry(
    from: &Path,
    to: &Path,
    way: &Path,
) -> Result<Vec<(PathBuf, Permissions)>, CodeError> {
    let about = from.symlink_metadata()?;
    let kind = about.file_type();
    let mut folders = Vec::new();
    if kind.is_dir() {
        fs::create_dir(to)?;
        for entry in from.read_dir()? {
            let entry = entry?;
            let name = entry.file_name();
            if name.to_str().is_some_and(is_of_git) {
                return Err(CodeError::HasGit);
            }
            folders.extend(copy_entry(
                &entry.path(),
                &to.join(&name),
                &way.join(&name),
            )?);
        }
        folders.push((way.to_owned(), about.permissions()));
    } else if kind.is_symlink() {
        link(&from.read_link()?, to)?;
    } else if kind.is_file() {
        fs::copy(from, to)?;
    } else {
        // To read a pipe or a device could wait for ever.
        return Err(CodeError::NotAllowed);
    }
    Ok(folders)
}

#[cfg(unix)]
fn link(leads_to: &Path, at: &Path) -> io::Result<()> {
    std::os::unix::fs::symlink(leads_to, at)
}

#[cfg(not(unix))]
fn link(_: &Path, _: &Path) -> io::Result<()> {
    Err(io::ErrorKind::Unsupported.into())
}

/// The name of a copy: the same first, then "Plan copy.pdf", "Plan copy 2.pdf" and so on. A copy of a copy goes on counting.
fn copy_name(name: &str, is_folder: bool, number: usize) -> String {
    if number == 0 {
        return name.to_owned();
    }
    let dot = name.rfind('.').filter(|at| !is_folder && *at > 0);
    let (stem, ending) = name.split_at(dot.unwrap_or(name.len()));
    let counted = stem.trim_end_matches(|sign: char| sign.is_ascii_digit());
    let stem = (counted.strip_suffix(" copy "))
        .or_else(|| stem.strip_suffix(" copy"))
        .unwrap_or(stem);
    match number {
        1 => format!("{stem} copy{ending}"),
        _ => format!("{stem} copy {number}{ending}"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_call_a_copy_as_the_finder_does() {
        for (name, is_folder, first, second) in [
            ("Plan.pdf", false, "Plan copy.pdf", "Plan copy 2.pdf"),
            ("Plan copy.pdf", false, "Plan copy.pdf", "Plan copy 2.pdf"),
            ("Plan copy 7.pdf", false, "Plan copy.pdf", "Plan copy 2.pdf"),
            ("v1.2", true, "v1.2 copy", "v1.2 copy 2"),
            (".env", false, ".env copy", ".env copy 2"),
            ("Notes 2", false, "Notes 2 copy", "Notes 2 copy 2"),
        ] {
            assert_eq!(copy_name(name, is_folder, 0), name);
            assert_eq!(copy_name(name, is_folder, 1), first);
            assert_eq!(copy_name(name, is_folder, 2), second);
        }
    }
}
