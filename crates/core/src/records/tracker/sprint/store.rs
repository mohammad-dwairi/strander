use rusqlite::{OptionalExtension, Row, Transaction, params};

use super::{Sprint, SprintDetails, SprintResult, SprintState};
use crate::foundation::values::{Id, Text};
use crate::records::RecordError;
use crate::records::database::columns::{Json, Word};

pub(in crate::records::tracker) fn no_details() -> SprintDetails {
    SprintDetails {
        goal: Text::default(),
        days: None,
    }
}

pub(in crate::records::tracker) fn create(
    transaction: &Transaction<'_>,
    tracker: Id,
    id: Id,
    details: SprintDetails,
) -> rusqlite::Result<Sprint> {
    let last: u32 = transaction.query_row(
        "SELECT coalesce(max(sprint_number), 0) FROM sprints WHERE tracker_id = ?1",
        [tracker],
        |row| row.get(0),
    )?;
    let sprint = Sprint {
        id,
        sprint_number: last + 1,
        revision: 1,
        details,
        state: SprintState::Planned,
        result: None,
    };
    transaction.execute(
        "INSERT INTO sprints (id, tracker_id, sprint_number, revision, details, state)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            id,
            tracker,
            sprint.sprint_number,
            sprint.revision,
            Json(&sprint.details),
            Word(sprint.state)
        ],
    )?;
    Ok(sprint)
}

pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    sprint: &Sprint,
) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE sprints SET revision = ?2, details = ?3, state = ?4, result = ?5 WHERE id = ?1",
        params![
            sprint.id,
            sprint.revision,
            Json(&sprint.details),
            Word(sprint.state),
            sprint.result.map(Json)
        ],
    )?;
    Ok(())
}

pub(in crate::records) fn of_tracker(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<Vec<Sprint>> {
    transaction
        .prepare_cached("SELECT * FROM sprints WHERE tracker_id = ?1 ORDER BY sprint_number")?
        .query_map([tracker], sprint_of)?
        .collect()
}

/// The sprint that runs in a tracker, of which there is one at most.
pub(in crate::records) fn running(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<Option<Sprint>> {
    transaction
        .prepare_cached("SELECT * FROM sprints WHERE tracker_id = ?1 AND state = ?2")?
        .query_row(params![tracker, Word(SprintState::Running)], sprint_of)
        .optional()
}

pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    tracker: Id,
    id: Id,
) -> Result<Sprint, RecordError> {
    transaction
        .prepare_cached("SELECT * FROM sprints WHERE id = ?1 AND tracker_id = ?2")?
        .query_row([id, tracker], sprint_of)
        .optional()?
        .ok_or(RecordError::SprintNotFound)
}

fn sprint_of(row: &Row<'_>) -> rusqlite::Result<Sprint> {
    let result: Option<Json<SprintResult>> = row.get("result")?;
    Ok(Sprint {
        id: row.get("id")?,
        sprint_number: row.get("sprint_number")?,
        revision: row.get("revision")?,
        details: row.get("details").map(|Json(details)| details)?,
        state: row.get("state").map(|Word(state)| state)?,
        result: result.map(|Json(result)| result),
    })
}

/// Deletes a sprint in which no ticket is any more.
pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM sprints WHERE id = ?1")?
        .execute([id])?;
    Ok(())
}

/// The tracker that has the sprint `id`.
pub(in crate::records) fn tracker_of(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<Id>> {
    transaction
        .prepare_cached("SELECT tracker_id FROM sprints WHERE id = ?1")?
        .query_row([id], |row| row.get(0))
        .optional()
}
