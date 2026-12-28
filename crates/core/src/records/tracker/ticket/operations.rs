use super::{Ticket, TicketProperty, TicketSpot, TicketStart, TicketText};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::tracker::board::TrackerAt;

impl Records {
    /// The ticket `id` of the tracker, whole.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, and when the records cannot be read.
    pub async fn read_ticket(&self, at: TrackerAt, id: Id) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.read_ticket(at, id)).await
    }

    /// Creates the ticket `id` with these choices, at `spot`. A second call with the same ids gives the ticket that is there.
    ///
    /// # Errors
    ///
    /// Fails when the tracker does not exist or has [`MOST_TICKETS`](super::MOST_TICKETS) already, when a choice names something that does not
    /// exist or does not fit the kind, and when the records cannot be read or written.
    pub async fn create_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        start: TicketStart,
        properties: Vec<TicketProperty>,
        spot: TicketSpot,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.create_ticket(at, id, start, &properties, spot))
            .await
    }

    /// Replaces what is written in the ticket `id`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when the ticket was written since, and when the records
    /// cannot be read or written.
    pub async fn change_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        text: TicketText,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.change_ticket(at, id, revision, text))
            .await
    }

    /// Makes choices about the ticket `id`, puts it somewhere else in the order of the tracker, or both. The last call wins, and
    /// the revision of what is written stays.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when a choice names something that does not exist or
    /// does not fit the kind, and when the records cannot be read or written.
    pub async fn arrange_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        properties: Vec<TicketProperty>,
        spot: Option<TicketSpot>,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.arrange_ticket(at, id, &properties, spot))
            .await
    }

    /// Deletes the ticket `id` for good, when it still is at `revision`, with its criteria, its comments and its subtasks. The
    /// tickets of an epic stay, and are in none then.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_ticket`] does.
    pub async fn delete_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_ticket(at, id, revision))
            .await
    }
}
