//! Another name for what is there already.

use std::io;
use std::path::Path;

use super::Code;
use super::failure::CodeError;
use super::place::entry;
use crate::foundation::values::Way;

impl Code {
    /// Gives the file or the folder at `way` the name `name`, where it is. It never takes the place of another one. A link
    /// is renamed itself, and not what it leads to.
    ///
    /// # Errors
    ///
    /// Fails when it is not there or cannot be renamed, when `name` is more than a name, and when something has it already.
    pub async fn rename(&self, way: Way, name: Way) -> Result<(), CodeError> {
        self.on_disk(move |root| rename(&entry(root, &way)?, &name))
            .await
    }
}

/// Gives what is at `path` another name in its folder, when nothing has that yet.
fn rename(path: &Path, name: &Way) -> Result<(), CodeError> {
    let name = name.as_str();
    if name.is_empty() || name.contains('/') {
        return Err(CodeError::BadName);
    }
    if path.file_name().is_some_and(|now| now == name) {
        return Ok(());
    }
    let to = path.with_file_name(name);
    match rename_to_free(path, &to) {
        // The disk of a Mac takes `readme.md` for `README.md`, so the file itself stands in its way.
        Err(error)
            if error.kind() == io::ErrorKind::AlreadyExists
                && is_itself_in_other_case(path, &to) =>
        {
            Ok(std::fs::rename(path, &to)?)
        }
        done => Ok(done?),
    }
}

/// Renames in one step, so that nothing is lost that another program puts there in the same moment.
#[cfg(unix)]
pub(super) fn rename_to_free(from: &Path, to: &Path) -> io::Result<()> {
    use rustix::fs::{CWD, RenameFlags, renameat_with};
    use rustix::io::Errno;

    match renameat_with(CWD, from, CWD, to, RenameFlags::NOREPLACE) {
        // Some disks, such as those of a network, cannot do both at once.
        Err(Errno::INVAL | Errno::NOTSUP | Errno::NOSYS) => rename_after_look(from, to),
        done => Ok(done?),
    }
}

#[cfg(not(unix))]
pub(super) fn rename_to_free(from: &Path, to: &Path) -> io::Result<()> {
    rename_after_look(from, to)
}

fn rename_after_look(from: &Path, to: &Path) -> io::Result<()> {
    match to.symlink_metadata() {
        Ok(_) => Err(io::ErrorKind::AlreadyExists.into()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => std::fs::rename(from, to),
        Err(error) => Err(error),
    }
}

/// Whether both names are of one file, and differ in their capitals alone.
#[cfg(unix)]
fn is_itself_in_other_case(from: &Path, to: &Path) -> bool {
    use std::os::unix::fs::MetadataExt;

    let lower = |path: &Path| {
        path.file_name()
            .map(|name| name.to_string_lossy().to_lowercase())
    };
    let id = |path: &Path| {
        path.symlink_metadata()
            .map(|file| (file.dev(), file.ino()))
            .ok()
    };
    lower(from) == lower(to) && id(from).is_some() && id(from) == id(to)
}

#[cfg(not(unix))]
fn is_itself_in_other_case(_: &Path, _: &Path) -> bool {
    false
}
