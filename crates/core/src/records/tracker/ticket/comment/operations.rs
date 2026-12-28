use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::people::CommentText;
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::ticket::Ticket;

impl Records {
    /// Adds the comment `id` to a ticket. A second call with the same ids changes nothing.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when the ticket has [`MOST_COMMENTS`](super::MOST_COMMENTS) already, and when
    /// the records cannot be read or written.
    pub async fn add_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.add_comment(at, ticket, id, text))
            .await
    }

    /// Replaces the text of the comment `id`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the comment does not exist in that ticket or was changed since, and when the records cannot be read or
    /// written.
    pub async fn change_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.change_comment(at, ticket, id, revision, text))
            .await
    }

    /// Deletes the comment `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_comment`] does.
    pub async fn delete_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.delete_comment(at, ticket, id, revision))
            .await
    }
}
