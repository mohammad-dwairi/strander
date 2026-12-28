use std::fs::File;
use std::io::{ErrorKind, Read};
use std::path::{Path, PathBuf};
use std::{fs, io};

use rusqlite::Connection;

use super::MOST_BYTES;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::on_disk;

pub(super) const FOLDER: &str = "attachments";

/// The files that other apps were given to open, each in a folder with the id of its attachment.
pub(super) const LENT: &str = "opened-attachments";

/// Removes the copies whose attachment was deleted, which the database keeps in mind until they are gone. One that cannot
/// be removed now is tried again after the next change.
pub(in crate::records) fn remove_deleted(connection: &Connection, data_folder: &Path) {
    // Whatever was deleted is gone for the person by now, so a file that is still there fails nothing.
    if let Err(error) = try_remove_deleted(connection, data_folder) {
        log::warn!("The files of deleted attachments could not be removed: {error}");
    }
}

fn try_remove_deleted(connection: &Connection, data_folder: &Path) -> Result<(), RecordError> {
    let deleted: Vec<Id> = connection
        .prepare_cached("SELECT id FROM deleted_files")?
        .query_map([], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    for id in deleted {
        let id_of_file = id.to_string();
        let removed = remove_folder(&data_folder.join(LENT).join(&id_of_file))
            .and_then(|()| fs::remove_file(data_folder.join(FOLDER).join(&id_of_file)));
        match removed {
            Err(error) if error.kind() != ErrorKind::NotFound => {
                log::warn!("The file of a deleted attachment could not be removed: {error}");
            }
            _ => {
                connection.execute("DELETE FROM deleted_files WHERE id = ?1", [id])?;
            }
        }
    }
    Ok(())
}

/// Removes what a former run left behind: copies that were never finished, and the files that other apps were given.
/// Nothing depends on it, so a failure is no more than a line in the log.
pub(in crate::records) fn tidy(data_folder: &Path) {
    let tidied = remove_folder(&data_folder.join(LENT)).and_then(|()| {
        let files = match fs::read_dir(data_folder.join(FOLDER)) {
            Err(error) if error.kind() == ErrorKind::NotFound => return Ok(()),
            files => files?,
        };
        for file in files {
            let path = file?.path();
            if path
                .extension()
                .is_some_and(|extension| extension == "part")
            {
                fs::remove_file(path)?;
            }
        }
        Ok(())
    });
    if let Err(error) = tidied {
        log::warn!("What was left of attached files could not be removed: {error}");
    }
}

pub(super) fn remove_folder(folder: &Path) -> io::Result<()> {
    match fs::remove_dir_all(folder) {
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
        done => done,
    }
}

/// A copy that is made, and that goes again unless it is kept.
pub(super) struct Copy {
    unfinished: PathBuf,
    finished: PathBuf,
    pub(super) size: u32,
}

impl Copy {
    /// Copies the bytes of the file at `from` and nothing else of it, so that no copy can be run as a program.
    pub(super) fn make(folder: &Path, id: Id, from: &Path) -> Result<Self, RecordError> {
        let unreadable = |_| RecordError::AttachmentUnreadable;
        // A pipe would be waited for without end, so what it is comes before it is opened.
        if !fs::metadata(from).map_err(unreadable)?.is_file() {
            return Err(RecordError::AttachmentUnreadable);
        }
        let source = File::open(from).map_err(unreadable)?;
        if source.metadata().map_err(unreadable)?.len() > u64::from(MOST_BYTES) {
            return Err(RecordError::AttachmentTooLarge);
        }
        fs::create_dir_all(folder).map_err(on_disk)?;
        let mut copy = Self {
            unfinished: folder.join(format!("{id}.part")),
            finished: folder.join(id.to_string()),
            size: 0,
        };
        let mut file = File::create(&copy.unfinished).map_err(on_disk)?;
        // It can grow while it is read.
        let mut source = source.take(u64::from(MOST_BYTES) + 1);
        let size = io::copy(&mut source, &mut file).map_err(on_disk)?;
        file.sync_all().map_err(on_disk)?;
        copy.size = u32::try_from(size)
            .ok()
            .filter(|&size| size <= MOST_BYTES)
            .ok_or(RecordError::AttachmentTooLarge)?;
        Ok(copy)
    }

    /// Gives it its name, as the last thing before the database is written.
    pub(super) fn keep(&self) -> Result<(), RecordError> {
        fs::rename(&self.unfinished, &self.finished).map_err(on_disk)?;
        // On the disk is also that the folder has it.
        (self.finished.parent())
            .map_or(Ok(()), |folder| File::open(folder)?.sync_all())
            .map_err(on_disk)
    }
}

impl Drop for Copy {
    fn drop(&mut self) {
        // Nothing is there any more once it was kept.
        fs::remove_file(&self.unfinished).ok();
    }
}
