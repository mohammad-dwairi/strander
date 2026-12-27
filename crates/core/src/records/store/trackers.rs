//! The trackers of each project, with their columns and sprints. Their tickets are in [`tickets`](super::tickets).

use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::changes::{Operation, Record};
use super::columns::{Json, Moment, Word};
use super::items::Place;
use super::tickets;
use super::{Store, Writing};
use crate::records::{
    Board, Column, ColumnMeaning, MOST_SPRINTS, MOST_TRACKERS, RecordError, Sprint, SprintDetails,
    SprintResult, SprintState, Tracker, TrackerAt, TrackerDetails, TrackerKey, TrackerSummary,
};
use crate::values::{Id, Line, Text};

impl Store {
    pub(in crate::records) fn list_trackers(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<TrackerSummary>, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            let trackers: Vec<_> = transaction
                .prepare_cached("SELECT * FROM trackers WHERE project_id = ?1 ORDER BY number")?
                .query_map([project], tracker_of)?
                .collect::<Result<_, _>>()?;
            let mut summaries = Vec::new();
            for mut tracker in trackers {
                tracker.columns = columns_of(transaction, tracker.id)?;
                let open = tickets::count_open(transaction, tracker.id)?;
                summaries.push(TrackerSummary { tracker, open });
            }
            Ok(summaries)
        })
    }

    pub(in crate::records) fn read_board(&self, at: TrackerAt) -> Result<Board, RecordError> {
        self.read_place(at.workspace_id, Some(at.project_id), |transaction, _| {
            Ok(Board {
                tracker: find(transaction, at)?,
                sprints: sprints_of(transaction, at.id)?,
                tickets: tickets::of_tracker(transaction, at.id)?,
            })
        })
    }

    pub(in crate::records) fn create_tracker(
        &self,
        at: TrackerAt,
        key: TrackerKey,
        details: TrackerDetails,
    ) -> Result<Tracker, RecordError> {
        self.write_place(
            at.workspace_id,
            Some(at.project_id),
            |transaction, place| {
                match find(transaction, at) {
                    Err(RecordError::TrackerNotFound) => {}
                    found => return found,
                }
                let is_there = |sql, params: &[&dyn rusqlite::ToSql]| {
                    transaction.prepare_cached(sql)?.exists(params)
                };
                if is_there("SELECT 1 FROM trackers WHERE id = ?1", &[&at.id])? {
                    return Err(RecordError::TrackerNotFound);
                }
                let has_key = "SELECT 1 FROM trackers WHERE workspace_id = ?1 AND key = ?2";
                if is_there(has_key, &[&at.workspace_id, &key])? {
                    return Err(RecordError::TrackerKeyTaken);
                }
                let count: usize = transaction.query_row(
                    "SELECT count(*) FROM trackers WHERE project_id = ?1",
                    [at.project_id],
                    |row| row.get(0),
                )?;
                if count >= MOST_TRACKERS {
                    return Err(RecordError::TooManyTrackers);
                }
                let now = OffsetDateTime::now_utc();
                let tracker = Tracker {
                    id: at.id,
                    revision: 1,
                    key,
                    columns: first_columns(details.uses_sprints),
                    details,
                    created_at: now,
                    updated_at: now,
                };
                insert(transaction, at, &tracker)?;
                let operation = place.begin(transaction, now)?;
                operation.created(Record::Tracker, at.id, &tracker)?;
                if tracker.details.uses_sprints {
                    let sprint = new_sprint(transaction, at.id, Id::new(), no_details())?;
                    operation.created(Record::Sprint, sprint.id, &sprint)?;
                }
                Ok(tracker)
            },
        )
    }

    pub(in crate::records) fn change_tracker(
        &self,
        at: TrackerAt,
        revision: u32,
        details: TrackerDetails,
    ) -> Result<Tracker, RecordError> {
        self.write_tracker(at, |transaction, place, before| {
            check_revision(&before, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = Tracker {
                revision: revision + 1,
                details,
                updated_at: now,
                ..before.clone()
            };
            save(transaction, &after)?;
            let operation = place.begin(transaction, now)?;
            operation.changed(Record::Tracker, at.id, &before, &after)?;
            // Whoever turns sprints on finds one to plan.
            if after.details.uses_sprints && sprints_of(transaction, at.id)?.is_empty() {
                let sprint = new_sprint(transaction, at.id, Id::new(), no_details())?;
                operation.created(Record::Sprint, sprint.id, &sprint)?;
            }
            Ok(after)
        })
    }

    pub(in crate::records) fn rename_column(
        &self,
        at: TrackerAt,
        id: Id,
        name: Line<40>,
    ) -> Result<Tracker, RecordError> {
        self.write_tracker(at, |transaction, place, mut tracker| {
            let column = (tracker.columns.iter_mut())
                .find(|column| column.id == id)
                .ok_or(RecordError::ColumnNotFound)?;
            let before = column.clone();
            column.name = name;
            save_column(transaction, column)?;
            place
                .begin(transaction, OffsetDateTime::now_utc())?
                .changed(Record::Column, id, &before, column)?;
            Ok(tracker)
        })
    }

    pub(in crate::records) fn delete_tracker(
        &self,
        at: TrackerAt,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_tracker(at, |transaction, place, tracker| {
            check_revision(&tracker, revision)?;
            let operation = place.begin(transaction, OffsetDateTime::now_utc())?;
            delete_one(transaction, &operation, at.id)
        })
    }

    pub(in crate::records) fn create_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let sprints = sprints_of(transaction, at.id)?;
            if let Some(sprint) = sprints.iter().find(|sprint| sprint.id == id) {
                return Ok(sprint.clone());
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM sprints WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::SprintNotFound);
            }
            if sprints.len() >= MOST_SPRINTS {
                return Err(RecordError::TooManySprints);
            }
            let sprint = new_sprint(transaction, at.id, id, details)?;
            place
                .begin(transaction, OffsetDateTime::now_utc())?
                .created(Record::Sprint, id, &sprint)?;
            Ok(sprint)
        })
    }

    pub(in crate::records) fn change_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.write_sprint(at, id, revision, |_, before| {
            Ok(Sprint {
                details,
                ..before.clone()
            })
        })
    }

    pub(in crate::records) fn start_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.write_sprint(at, id, revision, |transaction, before| {
            if before.state != SprintState::Planned {
                return Err(RecordError::SprintStarted);
            }
            let is_running = |sprint: &Sprint| sprint.state == SprintState::Running;
            if sprints_of(transaction, at.id)?.iter().any(is_running) {
                return Err(RecordError::SprintRunning);
            }
            Ok(Sprint {
                details,
                state: SprintState::Running,
                ..before.clone()
            })
        })
    }

    pub(in crate::records) fn finish_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        next: Option<Id>,
    ) -> Result<Sprint, RecordError> {
        self.write_tracker(at, |transaction, place, tracker| {
            let before = find_sprint(transaction, at.id, id)?;
            if before.state != SprintState::Running {
                return Err(RecordError::SprintNotRunning);
            }
            if let Some(next) = next
                && find_sprint(transaction, at.id, next)?.state != SprintState::Planned
            {
                return Err(RecordError::SprintStarted);
            }
            let is_done = |column: Id| {
                let column = tracker.columns.iter().find(|one| one.id == column);
                column.is_some_and(|column| column.meaning == ColumnMeaning::Done)
            };
            let now = OffsetDateTime::now_utc();
            let operation = place.begin(transaction, now)?;
            let mut result = SprintResult {
                tickets: 0,
                tickets_done: 0,
                points: 0,
                points_done: 0,
            };
            for ticket in tickets::of_sprint(transaction, at.id, id)? {
                let points = (ticket.points)
                    .map_or(0, |points| u32::try_from(points.get()).unwrap_or_default());
                result.tickets += 1;
                result.points += points;
                if is_done(ticket.column_id) {
                    result.tickets_done += 1;
                    result.points_done += points;
                } else {
                    tickets::put_into_sprint(transaction, &operation, at.id, ticket.id, next, now)?;
                }
            }
            let after = Sprint {
                revision: before.revision + 1,
                state: SprintState::Finished,
                result: Some(result),
                ..before.clone()
            };
            save_sprint(transaction, &after)?;
            operation.changed(Record::Sprint, id, &before, &after)?;
            Ok(after)
        })
    }

    pub(in crate::records) fn delete_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let sprint = find_sprint(transaction, at.id, id)?;
            if sprint.revision != revision {
                return Err(RecordError::SprintChanged);
            }
            if sprint.state != SprintState::Planned {
                return Err(RecordError::SprintStarted);
            }
            let now = OffsetDateTime::now_utc();
            let operation = place.begin(transaction, now)?;
            for ticket in tickets::of_sprint(transaction, at.id, id)? {
                tickets::put_into_sprint(transaction, &operation, at.id, ticket.id, None, now)?;
            }
            transaction.execute("DELETE FROM sprints WHERE id = ?1", [id])?;
            operation.deleted_for_good(Record::Sprint, id)
        })
    }

    /// Gives `work` a tracker that must exist, for work that changes what is in it.
    pub(super) fn write_tracker<T>(
        &self,
        at: TrackerAt,
        work: impl FnOnce(&Writing<'_>, Place, Tracker) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.write_place(
            at.workspace_id,
            Some(at.project_id),
            |transaction, place| {
                let tracker = find(transaction, at)?;
                work(transaction, place, tracker)
            },
        )
    }

    /// Changes the sprint `id`, when it still is at `revision`, to what `work` makes of it.
    fn write_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        work: impl FnOnce(&Transaction<'_>, &Sprint) -> Result<Sprint, RecordError>,
    ) -> Result<Sprint, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = find_sprint(transaction, at.id, id)?;
            if before.revision != revision {
                return Err(RecordError::SprintChanged);
            }
            let after = Sprint {
                revision: revision + 1,
                ..work(transaction, &before)?
            };
            save_sprint(transaction, &after)?;
            place
                .begin(transaction, OffsetDateTime::now_utc())?
                .changed(Record::Sprint, id, &before, &after)?;
            Ok(after)
        })
    }
}

/// Deletes the trackers of a project with all that is in them.
pub(super) fn delete_all_of(transaction: &Transaction<'_>, project: Id) -> rusqlite::Result<()> {
    delete(transaction, "project_id", project)
}

/// Deletes one tracker with all that is in it, and what the changes say of these.
pub(super) fn delete_one(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    let ids = |table: &str| -> Result<Vec<Id>, RecordError> {
        let ids = transaction
            .prepare(&format!("SELECT id FROM {table} WHERE tracker_id = ?1"))?
            .query_map([id], |row| row.get(0))?
            .collect::<Result<_, _>>()?;
        Ok(ids)
    };
    for ticket in ids("tickets")? {
        tickets::forget(transaction, operation, ticket)?;
    }
    for sprint in ids("sprints")? {
        operation.deleted_for_good(Record::Sprint, sprint)?;
    }
    for column in ids("tracker_columns")? {
        operation.deleted_for_good(Record::Column, column)?;
    }
    delete(transaction, "id", id)?;
    operation.deleted_for_good(Record::Tracker, id)
}

/// Deletes every tracker whose `column` is `id`, with all that is in it.
fn delete(transaction: &Transaction<'_>, column: &str, id: Id) -> rusqlite::Result<()> {
    let of_trackers = format!("tracker_id IN (SELECT id FROM trackers WHERE {column} = ?1)");
    let of_tickets = format!("ticket_id IN (SELECT id FROM tickets WHERE {of_trackers})");
    for statement in [
        format!("DELETE FROM ticket_links WHERE {of_tickets}"),
        format!("DELETE FROM ticket_pull_requests WHERE {of_tickets}"),
        format!("DELETE FROM comments WHERE {of_tickets}"),
        format!("DELETE FROM criteria WHERE {of_tickets}"),
        format!("DELETE FROM attachments WHERE {of_tickets}"),
        // A ticket names another one of the same tracker, which would have to go later.
        format!("UPDATE tickets SET parent_id = NULL WHERE {of_trackers}"),
        format!("DELETE FROM tickets WHERE {of_trackers}"),
        format!("DELETE FROM sprints WHERE {of_trackers}"),
        format!("DELETE FROM tracker_columns WHERE {of_trackers}"),
        format!("DELETE FROM pins WHERE {of_trackers}"),
        format!("DELETE FROM trackers WHERE {column} = ?1"),
    ] {
        transaction.execute(&statement, [id])?;
    }
    Ok(())
}

pub(super) fn find(transaction: &Transaction<'_>, at: TrackerAt) -> Result<Tracker, RecordError> {
    let mut tracker = transaction
        .prepare_cached("SELECT * FROM trackers WHERE id = ?1 AND project_id = ?2")?
        .query_row([at.id, at.project_id], tracker_of)
        .optional()?
        .ok_or(RecordError::TrackerNotFound)?;
    tracker.columns = columns_of(transaction, at.id)?;
    Ok(tracker)
}

fn check_revision(tracker: &Tracker, revision: u32) -> Result<(), RecordError> {
    if tracker.revision == revision {
        Ok(())
    } else {
        Err(RecordError::TrackerChanged)
    }
}

/// The columns that a new tracker has. The person can give them other names.
fn first_columns(uses_sprints: bool) -> Vec<Column> {
    let mut columns = vec![
        ("To do", ColumnMeaning::ToDo),
        ("Doing", ColumnMeaning::Doing),
        ("Done", ColumnMeaning::Done),
    ];
    if uses_sprints {
        columns.insert(2, ("In review", ColumnMeaning::Doing));
    }
    (columns.into_iter())
        .filter_map(|(name, meaning)| {
            let (id, name) = (Id::new(), Line::parse(name).ok()?);
            Some(Column { id, name, meaning })
        })
        .collect()
}

fn insert(transaction: &Transaction<'_>, at: TrackerAt, tracker: &Tracker) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO trackers (id, workspace_id, project_id, revision, key, name, uses_sprints, next_ticket,
         created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8, ?9)",
        params![
            tracker.id,
            at.workspace_id,
            at.project_id,
            tracker.revision,
            tracker.key,
            tracker.details.name,
            tracker.details.uses_sprints,
            Moment(tracker.created_at),
            Moment(tracker.updated_at)
        ],
    )?;
    for (place, column) in tracker.columns.iter().enumerate() {
        transaction.execute(
            "INSERT INTO tracker_columns (id, tracker_id, place, name, meaning) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![
                column.id,
                tracker.id,
                place,
                column.name,
                Word(column.meaning)
            ],
        )?;
    }
    Ok(())
}

/// Writes the details of a tracker, which has its new revision already.
pub(super) fn save(transaction: &Transaction<'_>, tracker: &Tracker) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE trackers SET revision = ?2, name = ?3, uses_sprints = ?4, updated_at = ?5 WHERE id = ?1",
        params![
            tracker.id,
            tracker.revision,
            tracker.details.name,
            tracker.details.uses_sprints,
            Moment(tracker.updated_at)
        ],
    )?;
    Ok(())
}

pub(super) fn save_column(transaction: &Transaction<'_>, column: &Column) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE tracker_columns SET name = ?2 WHERE id = ?1",
        params![column.id, column.name],
    )?;
    Ok(())
}

fn columns_of(transaction: &Transaction<'_>, tracker: Id) -> rusqlite::Result<Vec<Column>> {
    transaction
        .prepare_cached("SELECT * FROM tracker_columns WHERE tracker_id = ?1 ORDER BY place")?
        .query_map([tracker], column_of)?
        .collect()
}

pub(super) fn column_of(row: &Row<'_>) -> rusqlite::Result<Column> {
    Ok(Column {
        id: row.get("id")?,
        name: row.get("name")?,
        meaning: row.get("meaning").map(|Word(meaning)| meaning)?,
    })
}

/// A tracker without its columns.
fn tracker_of(row: &Row<'_>) -> rusqlite::Result<Tracker> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    Ok(Tracker {
        id: row.get("id")?,
        revision: row.get("revision")?,
        key: row.get("key")?,
        details: TrackerDetails {
            name: row.get("name")?,
            uses_sprints: row.get("uses_sprints")?,
        },
        columns: Vec::new(),
        created_at,
        updated_at,
    })
}

fn no_details() -> SprintDetails {
    SprintDetails {
        goal: Text::default(),
        days: None,
    }
}

fn new_sprint(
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

pub(super) fn save_sprint(transaction: &Transaction<'_>, sprint: &Sprint) -> rusqlite::Result<()> {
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

pub(super) fn sprints_of(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<Vec<Sprint>> {
    transaction
        .prepare_cached("SELECT * FROM sprints WHERE tracker_id = ?1 ORDER BY sprint_number")?
        .query_map([tracker], sprint_of)?
        .collect()
}

pub(super) fn find_sprint(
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
