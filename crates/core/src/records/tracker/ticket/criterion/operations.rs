use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::Records;
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::ticket::Ticket;

impl Records {
    /// Adds the criterion `id` to a ticket, behind all others. A second call with the same ids changes nothing.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when the ticket has [`MOST_CRITERIA`](super::MOST_CRITERIA) already, and when
    /// the records cannot be read or written.
    pub async fn add_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: Line<500>,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.add_criterion(at, ticket, id, text))
            .await
    }

    /// Replaces the criterion `id` of a ticket. It is one line, so the last change wins.
    ///
    /// # Errors
    ///
    /// Fails when the criterion does not exist in that ticket, and when the records cannot be read or written.
    pub async fn change_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: Line<500>,
        is_done: bool,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.change_criterion(at, ticket, id, text, is_done))
            .await
    }

    /// Deletes the criterion `id` of a ticket for good.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_criterion`] does.
    pub async fn delete_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.delete_criterion(at, ticket, id))
            .await
    }
}
