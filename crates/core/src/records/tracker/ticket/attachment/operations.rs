use std::path::PathBuf;

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::ticket::Ticket;

impl Records {
    /// Attaches a copy of the file at `from` to a ticket. A second call with the same id gives the ticket as it is.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket does not exist, when it has [`MOST_ATTACHMENTS`](super::MOST_ATTACHMENTS) already, when `from` is no file
    /// that can be read or has more than [`MOST_BYTES`](super::MOST_BYTES), and when the records cannot be read or written.
    pub async fn attach_file(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        from: PathBuf,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.attach_file(at, ticket, id, &from))
            .await
    }

    /// Writes an attached file to `to`, in the place of what is there.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the attachment does not exist, when its file is gone, when `to` cannot be written
    /// or is in Strander's own folder, and when the records cannot be read.
    pub async fn save_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: PathBuf,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.save_attachment(at, ticket, id, &to))
            .await
    }

    /// Makes a file of an attachment for another app to open, and gives its path. It is there until the next launch.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the attachment does not exist, when it is of a kind that is never opened, when
    /// its file is gone, and when the records cannot be read or the file cannot be written.
    pub async fn lend_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<PathBuf, RecordError> {
        self.on_disk(move |store| store.lend_attachment(at, ticket, id))
            .await
    }

    /// Deletes an attached file for good, Strander's copy of it too.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the attachment does not exist, and when the records cannot be read or written.
    pub async fn delete_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.delete_attachment(at, ticket, id))
            .await
    }
}
