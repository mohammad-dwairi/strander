use super::LinkedTicket;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::code::review::ReviewAt;
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::ticket::Ticket;

impl Records {
    /// Links a ticket to a plan, a document or a canvas of its project, or takes the link away.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the item does not exist, and when the records cannot be read or written.
    pub async fn link_ticket(
        &self,
        at: TrackerAt,
        ticket: Id,
        item: Id,
        is_linked: bool,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.link_ticket(at, ticket, item, is_linked))
            .await
    }

    /// Links a ticket to a pull request of a codebase of its project, by a link with the id `id`. A link that is there stays.
    ///
    /// # Errors
    ///
    /// Fails when the ticket or the codebase is not in the project, and when the records cannot be read or written.
    pub async fn link_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: ReviewAt,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.link_pull_request(at, ticket, id, &to))
            .await
    }

    /// Takes the link `id` of a ticket to a pull request away. One that is not there is no failure.
    ///
    /// # Errors
    ///
    /// Fails when there is no such ticket, and when the records cannot be read or written.
    pub async fn unlink_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.unlink_pull_request(at, ticket, id))
            .await
    }

    /// The tickets of a project that are linked to a pull request.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read.
    pub async fn list_tickets_of_pull_request(
        &self,
        of: ReviewAt,
    ) -> Result<Vec<LinkedTicket>, RecordError> {
        self.on_disk(move |store| store.list_tickets_of_pull_request(&of))
            .await
    }

    /// Every ticket of `project` that is linked to `item`, of any tracker, the one that was linked first at the start.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, and when the records cannot be read.
    pub async fn list_linked_tickets(
        &self,
        workspace: Id,
        project: Id,
        item: Id,
    ) -> Result<Vec<LinkedTicket>, RecordError> {
        self.on_disk(move |store| store.list_linked_tickets(workspace, project, item))
            .await
    }
}
