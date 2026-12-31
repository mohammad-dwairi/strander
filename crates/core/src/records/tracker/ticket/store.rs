use rusqlite::{OptionalExtension, Row, Transaction, params};
use serde_json::Value;
use time::OffsetDateTime;

use super::{
    MOST_TICKETS, Priority, Ticket, TicketKind, TicketProperty, TicketSpot, TicketStart,
    TicketSummary, TicketText, attachment, comment, criterion, link, places,
};
use crate::foundation::values::{Id, List, Text};
use crate::records::RecordError;
use crate::records::content::item::CanvasColour;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record, value};
use crate::records::database::columns::{Json, Moment, Word};
use crate::records::people::who_writes;
use crate::records::tracker::board::{ColumnMeaning, Tracker, TrackerAt};
use crate::records::tracker::sprint::SprintState;
use crate::records::tracker::{board, sprint};

/// What a list says of a ticket, so all but what is written in it.
pub(super) const SUMMARY: &str =
    "tickets.id, ticket_number, tickets.revision, kind, title, parent_id, column_id, sprint_id,
    priority, labels, points, due, colour, tickets.place, tickets.created_at, tickets.updated_at,
    (SELECT count(*) FROM criteria WHERE ticket_id = tickets.id) AS criteria_count,
    (SELECT count(*) FROM criteria WHERE ticket_id = tickets.id AND is_done) AS criteria_done,
    (SELECT count(*) FROM comments WHERE ticket_id = tickets.id) AS comment_count,
    (SELECT count(*) FROM ticket_links WHERE ticket_id = tickets.id) AS link_count,
    (SELECT json_group_array(json_object('id', id, 'codebaseId', codebase_id, 'repository', repository,
       'number', pull_request) ORDER BY number)
       FROM ticket_pull_requests WHERE ticket_id = tickets.id) AS pull_requests";

/// The colours of epics, in an order that keeps two that are alike apart.
const EPIC_COLOURS: [CanvasColour; 6] = [
    CanvasColour::Cyan,
    CanvasColour::Orange,
    CanvasColour::Purple,
    CanvasColour::Green,
    CanvasColour::Yellow,
    CanvasColour::Red,
];

/// A ticket as its own row has it.
#[derive(Debug, Clone)]
pub(in crate::records) struct Kept {
    pub(in crate::records) summary: TicketSummary,
    pub(in crate::records) description: Text<100_000>,
    author: Id,
}

impl Store {
    pub(super) fn read_ticket(&self, at: TrackerAt, id: Id) -> Result<Ticket, RecordError> {
        self.read_place(at.workspace_id, Some(at.project_id), |transaction, _| {
            board::find(transaction, at)?;
            whole(transaction, at.id, id)
        })
    }

    pub(super) fn create_ticket(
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
            let ticket_number = board::next_number(transaction, at.id)?;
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

    pub(super) fn change_ticket(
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

    pub(super) fn arrange_ticket(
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
                    put(transaction, at.id, id, spot)?;
                    operation.moved(Record::Ticket, id, stood, spot)?;
                }
            }
            whole(transaction, at.id, id)
        })
    }

    pub(super) fn delete_ticket(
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
            let operation = place.begin(transaction, now)?.of_several();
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
}

/// The tickets of a tracker, in the order of the person.
pub(in crate::records::tracker) fn of_tracker(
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

pub(in crate::records) fn of_sprint(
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

pub(in crate::records::tracker) fn count_open(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<u32> {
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

/// How many tickets there are, how many somebody works on and how many are done: of a sprint, or of the whole tracker.
pub(in crate::records::tracker) fn count(
    transaction: &Transaction<'_>,
    tracker: Id,
    sprint: Option<Id>,
) -> rusqlite::Result<(u32, u32, u32)> {
    transaction
        .prepare_cached(
            "SELECT count(*), count(*) FILTER (WHERE meaning = ?3), count(*) FILTER (WHERE meaning = ?4)
             FROM tickets JOIN tracker_columns ON tracker_columns.id = column_id
             WHERE tickets.tracker_id = ?1 AND (?2 IS NULL OR sprint_id = ?2) AND kind NOT IN (?5, ?6)",
        )?
        .query_row(
            params![
                tracker,
                sprint,
                Word(ColumnMeaning::Doing),
                Word(ColumnMeaning::Done),
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask)
            ],
            |row| Ok((row.get(0)?, row.get(1)?, row.get(2)?)),
        )
}

/// Plans the ticket for another sprint, or for none, as a part of `operation`.
pub(in crate::records::tracker) fn put_into_sprint(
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
pub(in crate::records) fn forget(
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

pub(in crate::records) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    forget(transaction, operation, id)?;
    remove(transaction, id)?;
    Ok(())
}

/// Deletes a ticket with what is in it, of which nothing else may be a part. What the changes say of it stays.
fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    link::remove_all_of(transaction, id)?;
    comment::remove_all_of(transaction, id)?;
    attachment::remove_all_of(transaction, id)?;
    criterion::remove_all_of(transaction, id)?;
    transaction
        .prepare_cached("DELETE FROM tickets WHERE id = ?1")?
        .execute([id])?;
    Ok(())
}

/// Deletes every ticket of a tracker with what is in it. What the changes say of them is forgotten by whoever calls.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<()> {
    // A ticket names another one of the same tracker, which would have to go later.
    transaction.execute(
        "UPDATE tickets SET parent_id = NULL WHERE tracker_id = ?1",
        [tracker],
    )?;
    for id in ids_of(transaction, tracker)? {
        remove(transaction, id)?;
    }
    Ok(())
}

pub(in crate::records) fn ids_of(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<Vec<Id>> {
    transaction
        .prepare_cached("SELECT id FROM tickets WHERE tracker_id = ?1")?
        .query_map([tracker], |row| row.get(0))?
        .collect()
}

/// The tracker that the ticket `id` is in.
pub(in crate::records) fn tracker_of(
    transaction: &Transaction<'_>,
    id: Id,
) -> Result<Id, RecordError> {
    transaction
        .prepare_cached("SELECT tracker_id FROM tickets WHERE id = ?1")?
        .query_row([id], |row| row.get(0))
        .optional()?
        .ok_or(RecordError::TicketNotFound)
}

/// Makes one choice about a ticket, when it can be made for one of its kind.
pub(in crate::records) fn set(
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
                && sprint::find(transaction, tracker.id, *sprint)?.state == SprintState::Finished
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
fn place_for(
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

/// Puts a ticket to `spot` in the order of its tracker.
pub(in crate::records) fn put(
    transaction: &Transaction<'_>,
    tracker: Id,
    id: Id,
    spot: TicketSpot,
) -> rusqlite::Result<()> {
    let place = place_for(transaction, tracker, id, spot)?;
    transaction
        .prepare_cached("UPDATE tickets SET place = ?2 WHERE id = ?1")?
        .execute(params![id, place])?;
    Ok(())
}

/// The ticket that stands right behind `ticket`.
pub(in crate::records) fn next_of(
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

pub(in crate::records) fn parts_of(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Vec<Id>> {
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

pub(in crate::records) fn find(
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
    let linked = transaction
        .prepare_cached("SELECT item_id FROM ticket_links WHERE ticket_id = ?1 ORDER BY number")?
        .query_map([id], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    Ok(Ticket {
        summary: kept.summary,
        description: kept.description,
        criteria: criterion::of_ticket(transaction, id)?,
        comments: comment::of_ticket(transaction, id)?,
        attachments: attachment::of_ticket(transaction, id)?,
        linked,
    })
}

/// Notes that something in the ticket was changed, and gives it as it is now.
pub(in crate::records) fn touch(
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
pub(in crate::records) fn said_of(ticket: &Kept) -> Result<Value, RecordError> {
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
pub(in crate::records) fn save(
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

pub(super) fn summary_of(row: &Row<'_>) -> rusqlite::Result<TicketSummary> {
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
