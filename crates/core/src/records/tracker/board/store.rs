use rusqlite::types::{Assign, FromSql, FromSqlResult, ValueRef};
use rusqlite::{OptionalExtension, Row, ToSql, Transaction, params};
use time::OffsetDateTime;

use super::{Column, ColumnMeaning, MOST_TRACKERS, Tracker, TrackerAt, TrackerDetails, TrackerKey};
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::database::changes::Record;
use crate::records::database::columns::{Moment, Word, refused};
use crate::records::database::{Store, Writing};
use crate::records::places::place::Place;
use crate::records::tracker::sprint;
use crate::records::tracker::sprint::no_details;

impl ToSql for TrackerKey {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl FromSql for TrackerKey {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::parse(value.as_str()?).ok_or_else(|| refused("it is no key of a tracker"))
    }
}

impl Store {
    pub(super) fn create_tracker(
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
                    let sprint = sprint::create(transaction, at.id, Id::new(), no_details())?;
                    operation.created(Record::Sprint, sprint.id, &sprint)?;
                }
                Ok(tracker)
            },
        )
    }

    pub(super) fn change_tracker(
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
            if after.details.uses_sprints && sprint::of_tracker(transaction, at.id)?.is_empty() {
                let sprint = sprint::create(transaction, at.id, Id::new(), no_details())?;
                operation.created(Record::Sprint, sprint.id, &sprint)?;
            }
            Ok(after)
        })
    }

    pub(super) fn rename_column(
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

    /// Gives `work` a tracker that must exist, for work that changes what is in it.
    pub(in crate::records) fn write_tracker<T>(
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
}

pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    at: TrackerAt,
) -> Result<Tracker, RecordError> {
    let mut tracker = transaction
        .prepare_cached("SELECT * FROM trackers WHERE id = ?1 AND project_id = ?2")?
        .query_row([at.id, at.project_id], tracker_of)
        .optional()?
        .ok_or(RecordError::TrackerNotFound)?;
    tracker.columns = columns_of(transaction, at.id)?;
    Ok(tracker)
}

pub(in crate::records) fn check_revision(
    tracker: &Tracker,
    revision: u32,
) -> Result<(), RecordError> {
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
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    tracker: &Tracker,
) -> rusqlite::Result<()> {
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

pub(in crate::records) fn save_column(
    transaction: &Transaction<'_>,
    column: &Column,
) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE tracker_columns SET name = ?2 WHERE id = ?1",
        params![column.id, column.name],
    )?;
    Ok(())
}

pub(in crate::records) fn columns_of(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<Vec<Column>> {
    transaction
        .prepare_cached("SELECT * FROM tracker_columns WHERE tracker_id = ?1 ORDER BY place")?
        .query_map([tracker], column_of)?
        .collect()
}

pub(in crate::records::tracker) fn column_of(row: &Row<'_>) -> rusqlite::Result<Column> {
    Ok(Column {
        id: row.get("id")?,
        name: row.get("name")?,
        meaning: row.get("meaning").map(|Word(meaning)| meaning)?,
    })
}

/// A tracker without its columns.
pub(in crate::records::tracker) fn tracker_of(row: &Row<'_>) -> rusqlite::Result<Tracker> {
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

/// The tracker that has the column `id`.
pub(in crate::records) fn tracker_with(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<Id>> {
    transaction
        .prepare_cached("SELECT tracker_id FROM tracker_columns WHERE id = ?1")?
        .query_row([id], |row| row.get(0))
        .optional()
}

/// The number of the next ticket of a tracker, which no other one gets, also when that one is deleted.
pub(in crate::records::tracker) fn next_number(
    transaction: &Transaction<'_>,
    tracker: Id,
) -> rusqlite::Result<u32> {
    transaction.query_row(
        "UPDATE trackers SET next_ticket = next_ticket + 1 WHERE id = ?1 RETURNING next_ticket - 1",
        [tracker],
        |row| row.get(0),
    )
}

/// The trackers of a project, the oldest first.
pub(in crate::records) fn ids_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<Vec<Id>> {
    transaction
        .prepare_cached("SELECT id FROM trackers WHERE project_id = ?1 ORDER BY number")?
        .query_map([project], |row| row.get(0))?
        .collect()
}

/// Deletes a tracker in which no ticket and no sprint is any more, with its columns.
pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    transaction.execute("DELETE FROM tracker_columns WHERE tracker_id = ?1", [id])?;
    transaction.execute("DELETE FROM trackers WHERE id = ?1", [id])?;
    Ok(())
}
