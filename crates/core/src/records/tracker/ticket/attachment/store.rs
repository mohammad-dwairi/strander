use std::fs;
use std::fs::File;
use std::io::ErrorKind;
use std::path::{Path, PathBuf};

use rusqlite::{Transaction, params};
use time::OffsetDateTime;

use super::copies::{Copy, FOLDER, LENT, remove_folder};
use super::file::can_open;
use super::{Attachment, MOST_ATTACHMENTS};
use crate::foundation::local_files::name_of;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::changes::Record;
use crate::records::database::columns::Moment;
use crate::records::database::{Store, on_disk};
use crate::records::people::who_writes;
use crate::records::saving::write_out;
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::ticket::Ticket;
use crate::records::tracker::ticket::store::{touch, whole};

impl Store {
    pub(super) fn attach_file(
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
        let name = name_of(from).ok_or(RecordError::AttachmentUnreadable)?;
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
    pub(super) fn save_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: &Path,
    ) -> Result<(), RecordError> {
        let mut from = self.open_copy(at, ticket, id)?.1;
        self.write_where_chosen(&mut from, to)
    }

    /// Makes a file for another app to open, under the name of the attachment. It can only be read, so that no app seems to
    /// change what is attached.
    pub(super) fn lend_attachment(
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

    pub(super) fn delete_attachment(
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

pub(in crate::records::tracker::ticket) fn of_ticket(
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

/// Deletes every attachment of a ticket. What the changes say of them is forgotten by whoever calls.
pub(in crate::records::tracker::ticket) fn remove_all_of(
    transaction: &Transaction<'_>,
    ticket: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM attachments WHERE ticket_id = ?1")?
        .execute([ticket])?;
    Ok(())
}
