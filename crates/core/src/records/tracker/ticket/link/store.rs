use rusqlite::{Params, Statement, Transaction, params};
use time::OffsetDateTime;

use super::{LinkedPullRequest, LinkedTicket};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::code::codebase;
use crate::records::code::review::ReviewAt;
use crate::records::content::item::{ItemKind, kind_of};
use crate::records::database::Store;
use crate::records::tracker::board::{TrackerAt, column_of};
use crate::records::tracker::ticket::store::{SUMMARY, summary_of, touch, whole};
use crate::records::tracker::ticket::{Ticket, store};

impl Store {
    pub(super) fn link_ticket(
        &self,
        at: TrackerAt,
        ticket: Id,
        item: Id,
        is_linked: bool,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            store::find(transaction, at.id, ticket)?;
            let changed = if is_linked {
                if kind_of(transaction, place, item)? == ItemKind::Scratch {
                    return Err(RecordError::ItemNotFound);
                }
                insert(transaction, ticket, item)?
            } else {
                remove(transaction, ticket, item)?
            };
            if !changed {
                return whole(transaction, at.id, ticket);
            }
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .referred(ticket, item, is_linked)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    /// Links a ticket to the pull request `to`. Of the repository there is what it says now, because the remote of a codebase can
    /// lead to another one later.
    pub(super) fn link_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: &ReviewAt,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            store::find(transaction, at.id, ticket)?;
            if to.project != at.project_id {
                return Err(RecordError::CodebaseNotFound);
            }
            codebase::check(transaction, to.project, to.codebase)?;
            let link = LinkedPullRequest {
                id,
                codebase_id: to.codebase,
                repository: to.repository.clone(),
                number: to.number,
            };
            if !insert_pull_request(transaction, ticket, &link)? {
                return whole(transaction, at.id, ticket);
            }
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .linked_pull_request(ticket, &link, true)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(super) fn unlink_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let found = store::find(transaction, at.id, ticket)?;
            let links = found.summary.pull_requests;
            let Some(link) = links.iter().find(|link| link.id == id) else {
                return whole(transaction, at.id, ticket);
            };
            remove_pull_request(transaction, id)?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .linked_pull_request(ticket, link, false)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(super) fn list_tickets_of_pull_request(
        &self,
        of: &ReviewAt,
    ) -> Result<Vec<LinkedTicket>, RecordError> {
        self.read_place(of.workspace, Some(of.project), |transaction, _| {
            codebase::check(transaction, of.project, of.codebase)?;
            let mut linked = transaction.prepare_cached(&format!(
                "SELECT {SUMMARY}, tickets.tracker_id, trackers.key FROM ticket_pull_requests AS linked
                 JOIN tickets ON tickets.id = linked.ticket_id
                 JOIN trackers ON trackers.id = tickets.tracker_id
                 WHERE linked.codebase_id = ?1 AND linked.repository = ?2 AND linked.pull_request = ?3
                 ORDER BY linked.number"
            ))?;
            let which = params![of.codebase, of.repository, of.number];
            Ok(linked_tickets(transaction, &mut linked, which)?)
        })
    }

    pub(super) fn list_linked_tickets(
        &self,
        workspace: Id,
        project: Id,
        item: Id,
    ) -> Result<Vec<LinkedTicket>, RecordError> {
        self.read_place(workspace, Some(project), |transaction, at| {
            kind_of(transaction, at, item)?;
            let mut linked = transaction.prepare_cached(&format!(
                "SELECT {SUMMARY}, tickets.tracker_id, trackers.key FROM ticket_links
                 JOIN tickets ON tickets.id = ticket_links.ticket_id
                 JOIN trackers ON trackers.id = tickets.tracker_id
                 WHERE item_id = ?1 ORDER BY ticket_links.number"
            ))?;
            Ok(linked_tickets(transaction, &mut linked, [item])?)
        })
    }
}

/// Links a ticket to a pull request, and tells whether it was not linked to the same one before.
pub(in crate::records) fn insert_pull_request(
    transaction: &Transaction<'_>,
    ticket: Id,
    link: &LinkedPullRequest,
) -> rusqlite::Result<bool> {
    let inserted = transaction.execute(
        "INSERT INTO ticket_pull_requests (id, ticket_id, codebase_id, repository, pull_request)
         VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING",
        params![
            link.id,
            ticket,
            link.codebase_id,
            link.repository,
            link.number
        ],
    )?;
    Ok(inserted > 0)
}

/// The tickets that `statement` finds, each with its tracker and its column.
fn linked_tickets(
    transaction: &Transaction<'_>,
    statement: &mut Statement<'_>,
    params: impl Params,
) -> rusqlite::Result<Vec<LinkedTicket>> {
    let mut column = transaction
        .prepare_cached("SELECT id, name, meaning FROM tracker_columns WHERE id = ?1")?;
    let tickets = statement.query_map(params, |row| {
        let ticket = summary_of(row)?;
        Ok(LinkedTicket {
            tracker_id: row.get("tracker_id")?,
            tracker_key: row.get("key")?,
            column: column.query_row([ticket.column_id], column_of)?,
            ticket,
        })
    })?;
    tickets.collect()
}

/// Takes the link `id` to a pull request away, and tells whether it was there.
pub(in crate::records) fn remove_pull_request(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<bool> {
    let removed = transaction.execute("DELETE FROM ticket_pull_requests WHERE id = ?1", [id])?;
    Ok(removed > 0)
}

/// Links a ticket to an item, and tells whether they were not linked before.
pub(in crate::records) fn insert(
    transaction: &Transaction<'_>,
    ticket: Id,
    item: Id,
) -> rusqlite::Result<bool> {
    let inserted = transaction.execute(
        "INSERT INTO ticket_links (ticket_id, item_id) VALUES (?1, ?2)
         ON CONFLICT (ticket_id, item_id) DO NOTHING",
        [ticket, item],
    )?;
    Ok(inserted > 0)
}

/// Takes the link of a ticket to an item away, and tells whether there was one.
pub(in crate::records) fn remove(
    transaction: &Transaction<'_>,
    ticket: Id,
    item: Id,
) -> rusqlite::Result<bool> {
    let removed = transaction.execute(
        "DELETE FROM ticket_links WHERE ticket_id = ?1 AND item_id = ?2",
        [ticket, item],
    )?;
    Ok(removed > 0)
}

/// Takes every link of a ticket away.
pub(in crate::records::tracker::ticket) fn remove_all_of(
    transaction: &Transaction<'_>,
    ticket: Id,
) -> rusqlite::Result<()> {
    for statement in [
        "DELETE FROM ticket_links WHERE ticket_id = ?1",
        "DELETE FROM ticket_pull_requests WHERE ticket_id = ?1",
    ] {
        transaction.prepare_cached(statement)?.execute([ticket])?;
    }
    Ok(())
}

/// Takes the links of every ticket to an item away.
pub(in crate::records) fn remove_all_to(
    transaction: &Transaction<'_>,
    item: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM ticket_links WHERE item_id = ?1")?
        .execute([item])?;
    Ok(())
}

/// Takes the links of every ticket to the pull requests of a codebase away.
pub(in crate::records) fn remove_all_to_codebase(
    transaction: &Transaction<'_>,
    codebase: Id,
) -> rusqlite::Result<()> {
    transaction.execute(
        "DELETE FROM ticket_pull_requests WHERE codebase_id = ?1",
        [codebase],
    )?;
    Ok(())
}
