use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{MOST_REMINDERS, Reminder, ReminderDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::Moment;
use crate::records::places::workspace;
use crate::records::places::workspace::{check_personal, note_saved};

impl Store {
    pub(super) fn list_reminders(&self, workspace: Id) -> Result<Vec<Reminder>, RecordError> {
        self.read(|transaction| {
            workspace::check(transaction, workspace)?;
            let mut all = transaction.prepare_cached(
                "SELECT * FROM reminders WHERE workspace_id = ?1 ORDER BY number",
            )?;
            let reminders = all.query_map([workspace], reminder_of)?;
            Ok(reminders.collect::<Result<_, _>>()?)
        })
    }

    pub(super) fn create_reminder(
        &self,
        workspace: Id,
        id: Id,
        details: ReminderDetails,
    ) -> Result<Reminder, RecordError> {
        self.write(|transaction| {
            check_personal(transaction, workspace)?;
            if let Some((owner, reminder)) = find(transaction, id)? {
                // The reminder of another workspace is never told of.
                return if owner == workspace {
                    Ok(reminder)
                } else {
                    Err(RecordError::ReminderNotFound)
                };
            }
            let now = OffsetDateTime::now_utc();
            let operation = Operation::begin(transaction, workspace, None, now)?;
            make_room(transaction, workspace, &operation)?;
            let reminder = Reminder {
                id,
                revision: 1,
                details,
                done_at: None,
                created_at: now,
                updated_at: now,
            };
            insert(transaction, workspace, &reminder)?;
            operation.created(Record::Reminder, id, &reminder)?;
            note_saved(transaction, workspace, now)?;
            Ok(reminder)
        })
    }

    pub(super) fn change_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ReminderDetails,
        is_done: bool,
    ) -> Result<Reminder, RecordError> {
        self.write(|transaction| {
            let before = reminder_at(transaction, workspace, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = Reminder {
                revision: revision + 1,
                details,
                done_at: is_done.then(|| before.done_at.unwrap_or(now)),
                updated_at: now,
                ..before.clone()
            };
            save(transaction, &after)?;
            let operation = Operation::begin(transaction, workspace, None, now)?;
            operation.changed(Record::Reminder, id, &before, &after)?;
            note_saved(transaction, workspace, now)?;
            Ok(after)
        })
    }

    pub(super) fn delete_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write(|transaction| {
            reminder_at(transaction, workspace, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let operation = Operation::begin(transaction, workspace, None, now)?;
            delete(transaction, id, &operation)?;
            note_saved(transaction, workspace, now)
        })
    }
}

/// Makes room for one more. Of a full list, the one that was done first goes.
fn make_room(
    transaction: &Transaction<'_>,
    workspace: Id,
    operation: &Operation<'_>,
) -> Result<(), RecordError> {
    let count: usize = transaction.query_row(
        "SELECT count(*) FROM reminders WHERE workspace_id = ?1",
        [workspace],
        |row| row.get(0),
    )?;
    if count < MOST_REMINDERS {
        return Ok(());
    }
    let done: Option<Id> = transaction
        .query_row(
            "SELECT id FROM reminders WHERE workspace_id = ?1 AND done_at IS NOT NULL
             ORDER BY done_at, number LIMIT 1",
            [workspace],
            |row| row.get(0),
        )
        .optional()?;
    delete(
        transaction,
        done.ok_or(RecordError::TooManyReminders)?,
        operation,
    )
}

pub(in crate::records) fn delete(
    transaction: &Transaction<'_>,
    id: Id,
    operation: &Operation<'_>,
) -> Result<(), RecordError> {
    transaction.execute("DELETE FROM reminders WHERE id = ?1", [id])?;
    operation.deleted_for_good(Record::Reminder, id)
}

/// Writes a reminder, which has its new revision already.
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    reminder: &Reminder,
) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE reminders SET revision = ?2, text = ?3, day = ?4, done_at = ?5, updated_at = ?6, time = ?7 WHERE id = ?1",
        params![
            reminder.id,
            reminder.revision,
            reminder.details.text,
            reminder.details.day,
            reminder.done_at.map(Moment),
            Moment(reminder.updated_at),
            reminder.details.time
        ],
    )?;
    Ok(())
}

/// The reminder `id`, with the workspace that it is in.
pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<(Id, Reminder)>> {
    transaction
        .prepare_cached("SELECT * FROM reminders WHERE id = ?1")?
        .query_row([id], |row| {
            Ok((row.get("workspace_id")?, reminder_of(row)?))
        })
        .optional()
}

/// The reminder `id` of `workspace`, when it is at `revision`.
fn reminder_at(
    transaction: &Transaction<'_>,
    workspace: Id,
    id: Id,
    revision: u32,
) -> Result<Reminder, RecordError> {
    workspace::check(transaction, workspace)?;
    let (_, reminder) = find(transaction, id)?
        .filter(|(owner, _)| *owner == workspace)
        .ok_or(RecordError::ReminderNotFound)?;
    if reminder.revision == revision {
        Ok(reminder)
    } else {
        Err(RecordError::ReminderChanged)
    }
}

pub(in crate::records) fn insert(
    transaction: &Transaction<'_>,
    workspace: Id,
    reminder: &Reminder,
) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO reminders
         (id, workspace_id, revision, text, day, done_at, created_at, updated_at, time)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            reminder.id,
            workspace,
            reminder.revision,
            reminder.details.text,
            reminder.details.day,
            reminder.done_at.map(Moment),
            Moment(reminder.created_at),
            Moment(reminder.updated_at),
            reminder.details.time
        ],
    )?;
    Ok(())
}

fn reminder_of(row: &Row<'_>) -> rusqlite::Result<Reminder> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    let done_at: Option<Moment> = row.get("done_at")?;
    Ok(Reminder {
        id: row.get("id")?,
        revision: row.get("revision")?,
        details: ReminderDetails {
            text: row.get("text")?,
            day: row.get("day")?,
            time: row.get("time")?,
        },
        done_at: done_at.map(|Moment(at)| at),
        created_at,
        updated_at,
    })
}
