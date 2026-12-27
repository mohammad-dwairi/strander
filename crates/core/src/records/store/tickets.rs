//! The tickets of each tracker, with their criteria, their comments and their links to items.

use rusqlite::{OptionalExtension, Params, Row, Statement, Transaction, params};
use serde_json::Value;
use time::OffsetDateTime;

use super::attachments;
use super::changes::{Operation, Record, value};
use super::columns::{Json, Moment, Word};
use super::items::kind_of;
use super::places;
use super::reviews::check_codebase;
use super::trackers::{column_of, find_sprint};
use super::{Store, Writing};
use crate::records::{
    CanvasColour, ColumnMeaning, Comment, CommentText, Criterion, ItemKind, LinkedPullRequest,
    LinkedTicket, MOST_COMMENTS, MOST_CRITERIA, MOST_TICKETS, Priority, RecordError, ReviewAt,
    SprintState, Ticket, TicketKind, TicketProperty, TicketSpot, TicketStart, TicketSummary,
    TicketText, Tracker, TrackerAt,
};
use crate::values::{Id, Line, List, Text};

/// What a list says of a ticket, so all but what is written in it.
const SUMMARY: &str =
    "tickets.id, ticket_number, tickets.revision, kind, title, parent_id, column_id, sprint_id,
    priority, labels, points, due, colour, tickets.place, tickets.created_at, tickets.updated_at,
    (SELECT count(*) FROM criteria WHERE ticket_id = tickets.id) AS criteria_count,
    (SELECT count(*) FROM criteria WHERE ticket_id = tickets.id AND is_done) AS criteria_done,
    (SELECT count(*) FROM comments WHERE ticket_id = tickets.id) AS comment_count,
    (SELECT count(*) FROM ticket_links WHERE ticket_id = tickets.id) AS link_count,
    (SELECT json_group_array(json_object('id', id, 'codebaseId', codebase_id, 'repository', repository,
       'number', pull_request) ORDER BY number)
       FROM ticket_pull_requests WHERE ticket_id = tickets.id) AS pull_requests";

/// A ticket as its own row has it.
#[derive(Debug, Clone)]
pub(super) struct Kept {
    pub(super) summary: TicketSummary,
    pub(super) description: Text<100_000>,
    author: Id,
}

impl Store {
    pub(in crate::records) fn read_ticket(
        &self,
        at: TrackerAt,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.read_place(at.workspace_id, Some(at.project_id), |transaction, _| {
            super::trackers::find(transaction, at)?;
            whole(transaction, at.id, id)
        })
    }

    pub(in crate::records) fn create_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        start: TicketStart,
        properties: &[TicketProperty],
        spot: TicketSpot,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, tracker| {
            if exists(transaction, id)? {
                return whole(transaction, at.id, id);
            }
            let count: usize = transaction.query_row(
                "SELECT count(*) FROM tickets WHERE tracker_id = ?1",
                [at.id],
                |row| row.get(0),
            )?;
            if count >= MOST_TICKETS {
                return Err(RecordError::TooManyTickets);
            }
            match (start.kind, start.part_of) {
                (TicketKind::Subtask, Some(of)) => {
                    if !find(transaction, at.id, of)?.summary.kind.is_work() {
                        return Err(RecordError::TicketDoesNotFit);
                    }
                }
                (TicketKind::Subtask, None) | (_, Some(_)) => {
                    return Err(RecordError::TicketDoesNotFit);
                }
                _ => {}
            }
            let now = OffsetDateTime::now_utc();
            let ticket_number = transaction.query_row(
                "UPDATE trackers SET next_ticket = next_ticket + 1 WHERE id = ?1
                 RETURNING next_ticket - 1",
                [at.id],
                |row| row.get(0),
            )?;
            let first = tracker.columns.first().ok_or(RecordError::ColumnNotFound)?;
            let mut ticket = Kept {
                summary: TicketSummary {
                    id,
                    ticket_number,
                    revision: 1,
                    kind: start.kind,
                    title: start.title,
                    parent_id: start.part_of,
                    column_id: first.id,
                    sprint_id: None,
                    priority: Priority::Medium,
                    labels: List::default(),
                    points: None,
                    due: None,
                    colour: match start.kind {
                        TicketKind::Epic => Some(next_colour(transaction, at.id)?),
                        _ => None,
                    },
                    place: place_for(transaction, at.id, id, spot)?,
                    criteria_done: 0,
                    criteria_count: 0,
                    comment_count: 0,
                    link_count: 0,
                    pull_requests: vec![],
                    created_at: now,
                    updated_at: now,
                },
                description: Text::default(),
                author: who_writes(transaction, now)?,
            };
            for property in properties {
                set(transaction, &tracker, &mut ticket.summary, property)?;
            }
            insert(transaction, at.id, &ticket)?;
            place
                .begin(transaction, now)?
                .created(Record::Ticket, id, &said_of(&ticket)?)?;
            whole(transaction, at.id, id)
        })
    }

    pub(in crate::records) fn change_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        text: TicketText,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = find(transaction, at.id, id)?;
            if before.summary.revision != revision {
                return Err(RecordError::TicketChanged);
            }
            let now = OffsetDateTime::now_utc();
            let mut after = before.clone();
            after.summary.revision += 1;
            after.summary.title = text.title;
            after.summary.updated_at = now;
            after.description = text.description;
            let operation = place.begin(transaction, now)?;
            save(transaction, &operation, &before, &after)?;
            whole(transaction, at.id, id)
        })
    }

    pub(in crate::records) fn arrange_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        properties: &[TicketProperty],
        spot: Option<TicketSpot>,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, tracker| {
            let before = find(transaction, at.id, id)?;
            let now = OffsetDateTime::now_utc();
            let mut after = before.clone();
            for property in properties {
                set(transaction, &tracker, &mut after.summary, property)?;
            }
            let operation = place.begin(transaction, now)?;
            if said_of(&before)? != said_of(&after)? {
                after.summary.updated_at = now;
                save(transaction, &operation, &before, &after)?;
            }
            if let Some(spot) = spot {
                let stood = TicketSpot {
                    before_id: next_of(transaction, at.id, &before.summary)?,
                };
                if spot != stood && spot.before_id != Some(id) {
                    let new = place_for(transaction, at.id, id, spot)?;
                    transaction
                        .prepare_cached("UPDATE tickets SET place = ?2 WHERE id = ?1")?
                        .execute(params![id, new])?;
                    operation.moved(Record::Ticket, id, stood, spot)?;
                }
            }
            whole(transaction, at.id, id)
        })
    }

    pub(in crate::records) fn delete_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let ticket = find(transaction, at.id, id)?.summary;
            if ticket.revision != revision {
                return Err(RecordError::TicketChanged);
            }
            let now = OffsetDateTime::now_utc();
            let operation = place.begin(transaction, now)?;
            for part in parts_of(transaction, id)? {
                if ticket.kind == TicketKind::Epic {
                    let before = find(transaction, at.id, part)?;
                    let mut after = before.clone();
                    after.summary.parent_id = None;
                    after.summary.updated_at = now;
                    save(transaction, &operation, &before, &after)?;
                } else {
                    delete(transaction, &operation, part)?;
                }
            }
            delete(transaction, &operation, id)
        })
    }

    pub(in crate::records) fn add_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: Line<500>,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = whole(transaction, at.id, ticket)?;
            if before.criteria.iter().any(|criterion| criterion.id == id) {
                return Ok(before);
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM criteria WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::CriterionNotFound);
            }
            if before.criteria.len() >= MOST_CRITERIA {
                return Err(RecordError::TooManyCriteria);
            }
            let criterion = Criterion {
                id,
                text,
                is_done: false,
            };
            transaction.execute(
                "INSERT INTO criteria (id, ticket_id, text, is_done) VALUES (?1, ?2, ?3, ?4)",
                params![id, ticket, criterion.text, criterion.is_done],
            )?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .created(Record::Criterion, id, &criterion)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn change_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: Line<500>,
        is_done: bool,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = criterion(transaction, at.id, ticket, id)?;
            let after = Criterion { id, text, is_done };
            transaction.execute(
                "UPDATE criteria SET text = ?2, is_done = ?3 WHERE id = ?1",
                params![id, after.text, is_done],
            )?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .changed(Record::Criterion, id, &before, &after)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn delete_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            criterion(transaction, at.id, ticket, id)?;
            transaction.execute("DELETE FROM criteria WHERE id = ?1", [id])?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .deleted_for_good(Record::Criterion, id)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn add_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = whole(transaction, at.id, ticket)?;
            if before.comments.iter().any(|comment| comment.id == id) {
                return Ok(before);
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM comments WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::CommentNotFound);
            }
            if before.comments.len() >= MOST_COMMENTS {
                return Err(RecordError::TooManyComments);
            }
            let now = OffsetDateTime::now_utc();
            let comment = Comment {
                id,
                revision: 1,
                author_id: who_writes(transaction, now)?,
                author_app: transaction.actor.app().cloned(),
                text,
                created_at: now,
                updated_at: now,
            };
            transaction.execute(
                "INSERT INTO comments (id, ticket_id, revision, author_id, text, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
                params![
                    id,
                    ticket,
                    comment.revision,
                    comment.author_id,
                    comment.text,
                    Moment(now)
                ],
            )?;
            place
                .begin(transaction, now)?
                .created(Record::Comment, id, &comment)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn change_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = comment_at(transaction, at.id, ticket, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = Comment {
                revision: revision + 1,
                text,
                updated_at: now,
                ..before.clone()
            };
            transaction.execute(
                "UPDATE comments SET revision = ?2, text = ?3, updated_at = ?4 WHERE id = ?1",
                params![id, after.revision, after.text, Moment(now)],
            )?;
            place
                .begin(transaction, now)?
                .changed(Record::Comment, id, &before, &after)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn delete_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            comment_at(transaction, at.id, ticket, id, revision)?;
            transaction.execute("DELETE FROM comments WHERE id = ?1", [id])?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .deleted_for_good(Record::Comment, id)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn link_ticket(
        &self,
        at: TrackerAt,
        ticket: Id,
        item: Id,
        is_linked: bool,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            find(transaction, at.id, ticket)?;
            let changed = if is_linked {
                if kind_of(transaction, place, item)? == ItemKind::Scratch {
                    return Err(RecordError::ItemNotFound);
                }
                transaction.execute(
                    "INSERT INTO ticket_links (ticket_id, item_id) VALUES (?1, ?2)
                     ON CONFLICT (ticket_id, item_id) DO NOTHING",
                    [ticket, item],
                )?
            } else {
                transaction.execute(
                    "DELETE FROM ticket_links WHERE ticket_id = ?1 AND item_id = ?2",
                    [ticket, item],
                )?
            };
            if changed == 0 {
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
    pub(in crate::records) fn link_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: &ReviewAt,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            find(transaction, at.id, ticket)?;
            if to.project != at.project_id {
                return Err(RecordError::CodebaseNotFound);
            }
            check_codebase(transaction, to.project, to.codebase)?;
            let link = LinkedPullRequest {
                id,
                codebase_id: to.codebase,
                repository: to.repository.clone(),
                number: to.number,
            };
            if insert_pull_request(transaction, ticket, &link)? == 0 {
                return whole(transaction, at.id, ticket);
            }
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .linked_pull_request(ticket, &link, true)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn unlink_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let found = find(transaction, at.id, ticket)?;
            let links = found.summary.pull_requests;
            let Some(link) = links.iter().find(|link| link.id == id) else {
                return whole(transaction, at.id, ticket);
            };
            transaction.execute("DELETE FROM ticket_pull_requests WHERE id = ?1", [id])?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .linked_pull_request(ticket, link, false)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(in crate::records) fn list_tickets_of_pull_request(
        &self,
        of: &ReviewAt,
    ) -> Result<Vec<LinkedTicket>, RecordError> {
        self.read_place(of.workspace, Some(of.project), |transaction, _| {
            check_codebase(transaction, of.project, of.codebase)?;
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

    pub(in crate::records) fn list_linked_tickets(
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

/// Puts the link into its table, and says how many there are more by it: none when the ticket has one to the same.
pub(super) fn insert_pull_request(
    transaction: &Writing<'_>,
    ticket: Id,
    link: &LinkedPullRequest,
) -> rusqlite::Result<usize> {
    transaction.execute(
        "INSERT INTO ticket_pull_requests (id, ticket_id, codebase_id, repository, pull_request)
         VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT DO NOTHING",
        params![
            link.id,
            ticket,
            link.codebase_id,
            link.repository,
            link.number
        ],
    )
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

/// The tickets of a tracker, in the order of the person.
pub(super) fn of_tracker(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<Vec<TicketSummary>> {
    transaction
        .prepare_cached(&format!(
            "SELECT {SUMMARY} FROM tickets WHERE tracker_id = ?1 ORDER BY place, number"
        ))?
        .query_map([tracker], summary_of)?
        .collect()
}

pub(super) fn of_sprint(
    transaction: &Transaction<'_>,
    tracker: Id,
    sprint: Id,
) -> rusqlite::Result<Vec<TicketSummary>> {
    transaction
        .prepare_cached(&format!(
            "SELECT {SUMMARY} FROM tickets WHERE tracker_id = ?1 AND sprint_id = ?2 ORDER BY place, number"
        ))?
        .query_map([tracker, sprint], summary_of)?
        .collect()
}

pub(super) fn count_open(transaction: &Transaction<'_>, tracker: Id) -> rusqlite::Result<u32> {
    transaction
        .prepare_cached(
            "SELECT count(*) FROM tickets JOIN tracker_columns ON tracker_columns.id = column_id
             WHERE tickets.tracker_id = ?1 AND meaning <> ?2 AND kind NOT IN (?3, ?4)",
        )?
        .query_row(
            params![
                tracker,
                Word(ColumnMeaning::Done),
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask)
            ],
            |row| row.get(0),
        )
}

/// Plans the ticket for another sprint, or for none, as a part of `operation`.
pub(super) fn put_into_sprint(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    tracker: Id,
    id: Id,
    sprint: Option<Id>,
    now: OffsetDateTime,
) -> Result<(), RecordError> {
    let before = find(transaction, tracker, id)?;
    let mut after = before.clone();
    after.summary.sprint_id = sprint;
    after.summary.updated_at = now;
    save(transaction, operation, &before, &after)
}

/// Takes what was written in the ticket out of the record of changes. The ticket itself is deleted by whoever calls.
pub(super) fn forget(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    for (table, record) in [
        ("criteria", Record::Criterion),
        ("comments", Record::Comment),
        ("attachments", Record::Attachment),
    ] {
        let ids: Vec<Id> = transaction
            .prepare_cached(&format!("SELECT id FROM {table} WHERE ticket_id = ?1"))?
            .query_map([id], |row| row.get(0))?
            .collect::<Result<_, _>>()?;
        for id in ids {
            operation.deleted_for_good(record, id)?;
        }
    }
    operation.deleted_for_good(Record::Ticket, id)
}

pub(super) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    forget(transaction, operation, id)?;
    for statement in [
        "DELETE FROM ticket_links WHERE ticket_id = ?1",
        "DELETE FROM ticket_pull_requests WHERE ticket_id = ?1",
        "DELETE FROM comments WHERE ticket_id = ?1",
        "DELETE FROM attachments WHERE ticket_id = ?1",
        "DELETE FROM criteria WHERE ticket_id = ?1",
        "DELETE FROM tickets WHERE id = ?1",
    ] {
        transaction.execute(statement, [id])?;
    }
    Ok(())
}

/// Makes one choice about a ticket, when it can be made for one of its kind.
pub(super) fn set(
    transaction: &Transaction<'_>,
    tracker: &Tracker,
    ticket: &mut TicketSummary,
    property: &TicketProperty,
) -> Result<(), RecordError> {
    let is_work = ticket.kind.is_work();
    match property {
        TicketProperty::Kind(kind) if is_work && kind.is_work() => ticket.kind = *kind,
        TicketProperty::Column(column) => {
            if !tracker.columns.iter().any(|one| one.id == *column) {
                return Err(RecordError::ColumnNotFound);
            }
            ticket.column_id = *column;
        }
        TicketProperty::Epic(epic) if is_work => {
            if let Some(epic) = epic
                && find(transaction, tracker.id, *epic)?.summary.kind != TicketKind::Epic
            {
                return Err(RecordError::TicketDoesNotFit);
            }
            ticket.parent_id = *epic;
        }
        TicketProperty::Sprint(sprint) if is_work => {
            if let Some(sprint) = sprint
                && ticket.sprint_id != Some(*sprint)
                && find_sprint(transaction, tracker.id, *sprint)?.state == SprintState::Finished
            {
                return Err(RecordError::SprintFinished);
            }
            ticket.sprint_id = *sprint;
        }
        TicketProperty::Priority(priority) => ticket.priority = *priority,
        TicketProperty::Labels(labels) => ticket.labels = labels.clone(),
        TicketProperty::Points(points) if is_work => ticket.points = *points,
        TicketProperty::Due(due) => ticket.due = *due,
        _ => return Err(RecordError::TicketDoesNotFit),
    }
    Ok(())
}

/// The person who uses this Mac, or the app that they let write here.
pub(super) fn who_writes(transaction: &Writing<'_>, now: OffsetDateTime) -> rusqlite::Result<Id> {
    let app = transaction.actor.app();
    let known = transaction
        .prepare_cached("SELECT id FROM people WHERE app IS ?1 ORDER BY number LIMIT 1")?
        .query_row([app], |row| row.get(0))
        .optional()?;
    if let Some(id) = known {
        return Ok(id);
    }
    let id = Id::new();
    transaction.execute(
        "INSERT INTO people (id, app, created_at) VALUES (?1, ?2, ?3)",
        params![id, app, Moment(now)],
    )?;
    Ok(id)
}

/// The colours of epics, in an order that keeps two that are alike apart.
const EPIC_COLOURS: [CanvasColour; 6] = [
    CanvasColour::Cyan,
    CanvasColour::Orange,
    CanvasColour::Purple,
    CanvasColour::Green,
    CanvasColour::Yellow,
    CanvasColour::Red,
];

/// The colour that the fewest epics of the tracker have, the first of them when several do.
fn next_colour(transaction: &Transaction<'_>, tracker: Id) -> rusqlite::Result<CanvasColour> {
    let colours: Vec<CanvasColour> = transaction
        .prepare_cached("SELECT colour FROM tickets WHERE tracker_id = ?1 AND colour IS NOT NULL")?
        .query_map([tracker], |row| row.get(0).map(|Word(colour)| colour))?
        .collect::<Result<_, _>>()?;
    let count = |colour| colours.iter().filter(|&&one| one == colour).count();
    Ok(EPIC_COLOURS
        .into_iter()
        .min_by_key(|&colour| count(colour))
        .unwrap_or(CanvasColour::Cyan))
}

/// A place at `spot` for the ticket `id`. When the one that it goes before is gone by now, that is behind all others.
pub(super) fn place_for(
    transaction: &Transaction<'_>,
    tracker: Id,
    id: Id,
    spot: TicketSpot,
) -> rusqlite::Result<String> {
    let place = |sql: &str, params: &[&dyn rusqlite::ToSql]| {
        transaction
            .prepare_cached(sql)?
            .query_row(params, |row| row.get::<_, Option<String>>(0))
            .optional()
            .map(Option::flatten)
    };
    let before = match spot.before_id {
        Some(other) => place(
            "SELECT place FROM tickets WHERE tracker_id = ?1 AND id = ?2",
            &[&tracker, &other],
        )?,
        None => None,
    };
    let after = place(
        "SELECT max(place) FROM tickets WHERE tracker_id = ?1 AND id <> ?2 AND (?3 IS NULL OR place < ?3)",
        &[&tracker, &id, &before],
    )?;
    Ok(places::between(after.as_deref(), before.as_deref()))
}

/// The ticket that stands right behind `ticket`.
pub(super) fn next_of(
    transaction: &Transaction<'_>,
    tracker: Id,
    ticket: &TicketSummary,
) -> rusqlite::Result<Option<Id>> {
    transaction
        .prepare_cached(
            "SELECT id FROM tickets WHERE tracker_id = ?1 AND place > ?2 ORDER BY place, number LIMIT 1",
        )?
        .query_row(params![tracker, ticket.place], |row| row.get(0))
        .optional()
}

pub(super) fn parts_of(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<Vec<Id>> {
    transaction
        .prepare_cached("SELECT id FROM tickets WHERE parent_id = ?1 ORDER BY number")?
        .query_map([id], |row| row.get(0))?
        .collect()
}

fn exists(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached("SELECT 1 FROM tickets WHERE id = ?1")?
        .exists([id])
}

pub(super) fn find(
    transaction: &Transaction<'_>,
    tracker: Id,
    id: Id,
) -> Result<Kept, RecordError> {
    transaction
        .prepare_cached(&format!(
            "SELECT {SUMMARY}, description, author_id FROM tickets WHERE id = ?1 AND tracker_id = ?2"
        ))?
        .query_row([id, tracker], |row| {
            Ok(Kept {
                summary: summary_of(row)?,
                description: row.get("description")?,
                author: row.get("author_id")?,
            })
        })
        .optional()?
        .ok_or(RecordError::TicketNotFound)
}

/// The ticket with all that is in it.
pub(super) fn whole(
    transaction: &Transaction<'_>,
    tracker: Id,
    id: Id,
) -> Result<Ticket, RecordError> {
    let kept = find(transaction, tracker, id)?;
    let criteria = transaction
        .prepare_cached("SELECT * FROM criteria WHERE ticket_id = ?1 ORDER BY number")?
        .query_map([id], |row| {
            Ok(Criterion {
                id: row.get("id")?,
                text: row.get("text")?,
                is_done: row.get("is_done")?,
            })
        })?
        .collect::<Result<_, _>>()?;
    let comments = transaction
        .prepare_cached(
            "SELECT comments.*, people.app FROM comments JOIN people ON people.id = author_id
             WHERE ticket_id = ?1 ORDER BY comments.number",
        )?
        .query_map([id], |row| {
            let Moment(created_at) = row.get("created_at")?;
            let Moment(updated_at) = row.get("updated_at")?;
            Ok(Comment {
                id: row.get("id")?,
                revision: row.get("revision")?,
                author_id: row.get("author_id")?,
                author_app: row.get("app")?,
                text: row.get("text")?,
                created_at,
                updated_at,
            })
        })?
        .collect::<Result<_, _>>()?;
    let linked = transaction
        .prepare_cached("SELECT item_id FROM ticket_links WHERE ticket_id = ?1 ORDER BY number")?
        .query_map([id], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    Ok(Ticket {
        summary: kept.summary,
        description: kept.description,
        criteria,
        comments,
        attachments: attachments::of_ticket(transaction, id)?,
        linked,
    })
}

fn criterion(
    transaction: &Transaction<'_>,
    tracker: Id,
    ticket: Id,
    id: Id,
) -> Result<Criterion, RecordError> {
    (whole(transaction, tracker, ticket)?.criteria.into_iter())
        .find(|criterion| criterion.id == id)
        .ok_or(RecordError::CriterionNotFound)
}

fn comment_at(
    transaction: &Transaction<'_>,
    tracker: Id,
    ticket: Id,
    id: Id,
    revision: u32,
) -> Result<Comment, RecordError> {
    let comment = (whole(transaction, tracker, ticket)?.comments.into_iter())
        .find(|comment| comment.id == id)
        .ok_or(RecordError::CommentNotFound)?;
    if comment.revision == revision {
        Ok(comment)
    } else {
        Err(RecordError::CommentChanged)
    }
}

/// Notes that something in the ticket was changed, and gives it as it is now.
pub(super) fn touch(
    transaction: &Transaction<'_>,
    tracker: Id,
    id: Id,
    now: OffsetDateTime,
) -> Result<Ticket, RecordError> {
    transaction
        .prepare_cached("UPDATE tickets SET updated_at = ?2 WHERE id = ?1")?
        .execute(params![id, Moment(now)])?;
    whole(transaction, tracker, id)
}

/// What the record of changes says of a ticket: all but its place, which a move tells, and the counts of what is in it.
pub(super) fn said_of(ticket: &Kept) -> Result<Value, RecordError> {
    let mut said = value(&ticket.summary)?;
    if let Some(fields) = said.as_object_mut() {
        for name in [
            "place",
            "criteriaDone",
            "criteriaCount",
            "commentCount",
            "linkCount",
            "pullRequests",
        ] {
            fields.remove(name);
        }
        fields.insert("description".into(), value(&ticket.description)?);
        fields.insert("authorId".into(), value(&ticket.author)?);
    }
    Ok(said)
}

fn insert(transaction: &Transaction<'_>, tracker: Id, ticket: &Kept) -> rusqlite::Result<()> {
    let summary = &ticket.summary;
    transaction.execute(
        "INSERT INTO tickets (id, tracker_id, ticket_number, revision, kind, title, parent_id, column_id, sprint_id,
         priority, labels, points, due, colour, place, author_id, created_at, updated_at, description)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)",
        params![
            summary.id,
            tracker,
            summary.ticket_number,
            summary.revision,
            Word(summary.kind),
            summary.title,
            summary.parent_id,
            summary.column_id,
            summary.sprint_id,
            Word(summary.priority),
            Json(&summary.labels),
            summary.points,
            summary.due,
            summary.colour.map(Word),
            summary.place,
            ticket.author,
            Moment(summary.created_at),
            Moment(summary.updated_at),
            ticket.description
        ],
    )?;
    Ok(())
}

/// Writes what a person can change of a ticket, but its place, with the record of it.
pub(super) fn save(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    before: &Kept,
    after: &Kept,
) -> Result<(), RecordError> {
    let summary = &after.summary;
    transaction
        .prepare_cached(
            "UPDATE tickets SET revision = ?2, kind = ?3, title = ?4, parent_id = ?5, column_id = ?6, sprint_id = ?7,
             priority = ?8, labels = ?9, points = ?10, due = ?11, updated_at = ?12, description = ?13
             WHERE id = ?1",
        )?
        .execute(params![
            summary.id,
            summary.revision,
            Word(summary.kind),
            summary.title,
            summary.parent_id,
            summary.column_id,
            summary.sprint_id,
            Word(summary.priority),
            Json(&summary.labels),
            summary.points,
            summary.due,
            Moment(summary.updated_at),
            after.description
        ])?;
    operation.changed(
        Record::Ticket,
        summary.id,
        &said_of(before)?,
        &said_of(after)?,
    )
}

fn summary_of(row: &Row<'_>) -> rusqlite::Result<TicketSummary> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    let colour: Option<Word<CanvasColour>> = row.get("colour")?;
    Ok(TicketSummary {
        id: row.get("id")?,
        ticket_number: row.get("ticket_number")?,
        revision: row.get("revision")?,
        kind: row.get("kind").map(|Word(kind)| kind)?,
        title: row.get("title")?,
        parent_id: row.get("parent_id")?,
        column_id: row.get("column_id")?,
        sprint_id: row.get("sprint_id")?,
        priority: row.get("priority").map(|Word(priority)| priority)?,
        labels: row.get("labels").map(|Json(labels)| labels)?,
        points: row.get("points")?,
        due: row.get("due")?,
        colour: colour.map(|Word(colour)| colour),
        place: row.get("place")?,
        criteria_done: row.get("criteria_done")?,
        criteria_count: row.get("criteria_count")?,
        comment_count: row.get("comment_count")?,
        link_count: row.get("link_count")?,
        pull_requests: row.get("pull_requests").map(|Json(links)| links)?,
        created_at,
        updated_at,
    })
}
