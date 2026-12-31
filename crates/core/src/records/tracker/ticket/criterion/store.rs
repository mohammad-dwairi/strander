use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{Criterion, MOST_CRITERIA};
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::Record;
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::ticket::store::{touch, whole};
use crate::records::tracker::ticket::{Ticket, store};

impl Store {
    pub(super) fn add_criterion(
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

    pub(super) fn change_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: Line<500>,
        is_done: bool,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = of(transaction, at.id, ticket, id)?;
            let after = Criterion { id, text, is_done };
            save(transaction, &after)?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .changed(Record::Criterion, id, &before, &after)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(super) fn delete_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            of(transaction, at.id, ticket, id)?;
            remove(transaction, id)?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .deleted_for_good(Record::Criterion, id)?;
            touch(transaction, at.id, ticket, now)
        })
    }
}

/// The criterion `id` of that ticket.
fn of(
    transaction: &Transaction<'_>,
    tracker: Id,
    ticket: Id,
    id: Id,
) -> Result<Criterion, RecordError> {
    store::find(transaction, tracker, ticket)?;
    find(transaction, id)?
        .filter(|(of, _)| *of == ticket)
        .map(|(_, criterion)| criterion)
        .ok_or(RecordError::CriterionNotFound)
}

/// The criteria of a ticket, in the order in which they were added.
pub(in crate::records::tracker::ticket) fn of_ticket(
    transaction: &Transaction<'_>,
    ticket: Id,
) -> rusqlite::Result<Vec<Criterion>> {
    transaction
        .prepare_cached("SELECT * FROM criteria WHERE ticket_id = ?1 ORDER BY number")?
        .query_map([ticket], criterion_of)?
        .collect()
}

fn criterion_of(row: &Row<'_>) -> rusqlite::Result<Criterion> {
    Ok(Criterion {
        id: row.get("id")?,
        text: row.get("text")?,
        is_done: row.get("is_done")?,
    })
}

/// The criterion `id` with the ticket that it is of.
pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<(Id, Criterion)>> {
    transaction
        .prepare_cached("SELECT * FROM criteria WHERE id = ?1")?
        .query_row([id], |row| Ok((row.get("ticket_id")?, criterion_of(row)?)))
        .optional()
}

/// Writes what a criterion says from now on.
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    criterion: &Criterion,
) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE criteria SET text = ?2, is_done = ?3 WHERE id = ?1",
        params![criterion.id, criterion.text, criterion.is_done],
    )?;
    Ok(())
}

pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    transaction.execute("DELETE FROM criteria WHERE id = ?1", [id])?;
    Ok(())
}

/// Deletes every criterion of a ticket. What the changes say of them is forgotten by whoever calls.
pub(in crate::records::tracker::ticket) fn remove_all_of(
    transaction: &Transaction<'_>,
    ticket: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM criteria WHERE ticket_id = ?1")?
        .execute([ticket])?;
    Ok(())
}
