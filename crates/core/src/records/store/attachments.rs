//! The files that are attached to tickets. The database says what each is, and Strander's own copy of its bytes is in the
//! folder [`FOLDER`] beside it, under the id alone: no name that somebody gave a file is ever a path here.
//!
//! A copy is complete before the database knows of it, and it goes only once the database has forgotten it. Whatever
//! happens to the app between the two leaves a file too many and never one too few.

use std::fs::{self, File};
use std::io::{self, ErrorKind, Read};
use std::path::{Path, PathBuf};

use rusqlite::{Connection, Transaction, params};
use time::OffsetDateTime;

use super::changes::Record;
use super::columns::Moment;
use super::tickets::{touch, who_writes, whole};
use super::{Store, on_disk};
use crate::records::{
    Attachment, MOST_ATTACHMENTS, MOST_BYTES, RecordError, Ticket, TrackerAt, attachment_name,
    can_open,
};
use crate::values::Id;

const FOLDER: &str = "attachments";
/// The files that other apps were given to open, each in a folder with the id of its attachment.
const LENT: &str = "opened-attachments";

impl Store {
    pub(in crate::records) fn attach_file(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        from: &Path,
    ) -> Result<Ticket, RecordError> {
        // Refused before anything is copied in vain.
        let known = self.read_ticket(at, ticket)?;
        if known.attachments.iter().any(|one| one.id == id) {
            return Ok(known);
        }
        check_room(&known)?;
        let name = attachment_name(from).ok_or(RecordError::AttachmentUnreadable)?;
        let copy = Copy::make(&self.data_folder.join(FOLDER), id, from)?;

        self.write_tracker(at, |transaction, place, _| {
            let before = whole(transaction, at.id, ticket)?;
            check_room(&before)?;
            let is_known = transaction
                .prepare_cached("SELECT 1 FROM attachments WHERE id = ?1")?
                .exists([id])?;
            if is_known {
                return Err(RecordError::AttachmentNotFound);
            }
            let now = OffsetDateTime::now_utc();
            let attachment = Attachment {
                id,
                can_open: can_open(&name),
                name,
                size: copy.size,
                author_id: who_writes(transaction, now)?,
                created_at: now,
            };
            transaction.execute(
                "INSERT INTO attachments (id, ticket_id, name, size, author_id, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    id,
                    ticket,
                    attachment.name,
                    attachment.size,
                    attachment.author_id,
                    Moment(now)
                ],
            )?;
            place
                .begin(transaction, now)?
                .created(Record::Attachment, id, &attachment)?;
            let after = touch(transaction, at.id, ticket, now)?;
            copy.keep()?;
            Ok(after)
        })
    }

    /// Writes the bytes of an attachment to `to`, in the place of what is there.
    pub(in crate::records) fn save_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: &Path,
    ) -> Result<(), RecordError> {
        let mut from = self.open_copy(at, ticket, id)?.1;
        self.write_where_chosen(&mut from, to)
    }

    /// Writes a file to where the person chose, in the place of the one that is there.
    pub(in crate::records) fn write_where_chosen(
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

    /// Makes a file for another app to open, under the name of the attachment. It can only be read, so that no app seems to
    /// change what is attached.
    pub(in crate::records) fn lend_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<PathBuf, RecordError> {
        let (attachment, mut from) = self.open_copy(at, ticket, id)?;
        if !attachment.can_open {
            return Err(RecordError::AttachmentNotOpened);
        }
        let folder = self.data_folder.join(LENT).join(id.to_string());
        // The one from the last time, which cannot be written.
        remove_folder(&folder).map_err(on_disk)?;
        fs::create_dir_all(&folder).map_err(on_disk)?;
        let lent = folder.join(attachment.name.as_str());
        let file = File::create(&lent).map_err(on_disk)?;
        write_out(&mut from, file, &lent).map_err(on_disk)?;
        let mut permissions = fs::metadata(&lent).map_err(on_disk)?.permissions();
        permissions.set_readonly(true);
        fs::set_permissions(&lent, permissions).map_err(on_disk)?;
        Ok(lent)
    }

    pub(in crate::records) fn delete_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            find(&whole(transaction, at.id, ticket)?, id)?;
            transaction.execute("DELETE FROM attachments WHERE id = ?1", [id])?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .deleted_for_good(Record::Attachment, id)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    fn open_copy(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<(Attachment, File), RecordError> {
        let attachment = find(&self.read_ticket(at, ticket)?, id)?.clone();
        let path = self.data_folder.join(FOLDER).join(id.to_string());
        let file = File::open(path).map_err(|error| match error.kind() {
            ErrorKind::NotFound => RecordError::AttachmentMissing,
            _ => on_disk(error),
        })?;
        Ok((attachment, file))
    }
}

fn find(ticket: &Ticket, id: Id) -> Result<&Attachment, RecordError> {
    (ticket.attachments.iter())
        .find(|attachment| attachment.id == id)
        .ok_or(RecordError::AttachmentNotFound)
}

fn check_room(ticket: &Ticket) -> Result<(), RecordError> {
    if ticket.attachments.len() >= MOST_ATTACHMENTS {
        return Err(RecordError::TooManyAttachments);
    }
    Ok(())
}

pub(super) fn of_ticket(
    transaction: &Transaction<'_>,
    ticket: Id,
) -> rusqlite::Result<Vec<Attachment>> {
    transaction
        .prepare_cached("SELECT * FROM attachments WHERE ticket_id = ?1 ORDER BY number")?
        .query_map([ticket], |row| {
            let Moment(created_at) = row.get("created_at")?;
            let name = row.get("name")?;
            Ok(Attachment {
                id: row.get("id")?,
                can_open: can_open(&name),
                name,
                size: row.get("size")?,
                author_id: row.get("author_id")?,
                created_at,
            })
        })?
        .collect()
}

/// Removes the copies whose attachment was deleted, which the database keeps in mind until they are gone. One that cannot
/// be removed now is tried again after the next change.
pub(super) fn remove_deleted(
    connection: &Connection,
    data_folder: &Path,
) -> Result<(), RecordError> {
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
pub(super) fn tidy(data_folder: &Path) {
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

fn remove_folder(folder: &Path) -> io::Result<()> {
    match fs::remove_dir_all(folder) {
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(()),
        done => done,
    }
}

/// Writes a file that leaves Strander, and tells macOS that it came from elsewhere, as a browser does with a download: the
/// system and the apps are as careful with it then as they were before it was attached.
fn write_out(from: &mut impl Read, mut file: File, to: &Path) -> io::Result<()> {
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

/// A copy that is made, and that goes again unless it is kept.
struct Copy {
    unfinished: PathBuf,
    finished: PathBuf,
    size: u32,
}

impl Copy {
    /// Copies the bytes of the file at `from` and nothing else of it, so that no copy can be run as a program.
    fn make(folder: &Path, id: Id, from: &Path) -> Result<Self, RecordError> {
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
    fn keep(&self) -> Result<(), RecordError> {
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
