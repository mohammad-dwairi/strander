//! The reminders of each workspace, in a file of their own beside that of the projects: `reminders/<id of the
//! workspace>.json`. Reads and writes run under the lock of the projects' file.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::RecordsFile;
use crate::local;
use crate::records::{MOST_REMINDERS, RecordError, Reminder, ReminderDetails};
use crate::values::Id;

const FOLDER: &str = "reminders";
/// Raise it with every change of the file's shape or of what it says.
const VERSION: u64 = 1;

/// What a file holds.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Document {
    version: u64,
    reminders: Vec<Reminder>,
}

impl Document {
    /// Where the reminder `id` is, when it is at `revision`.
    fn place_at(&self, id: Id, revision: u32) -> Result<usize, RecordError> {
        let place = (self.reminders.iter())
            .position(|reminder| reminder.id == id)
            .ok_or(RecordError::ReminderNotFound)?;
        if self.reminders[place].revision == revision {
            Ok(place)
        } else {
            Err(RecordError::ReminderChanged)
        }
    }

    /// Makes room for one more. Of a full list, the one that was done first goes.
    fn make_room(&mut self) -> Result<(), RecordError> {
        if self.reminders.len() < MOST_REMINDERS {
            return Ok(());
        }
        let done = (self.reminders.iter().enumerate())
            .filter_map(|(place, reminder)| Some((reminder.done_at?, place)))
            .min();
        let (_, place) = done.ok_or(RecordError::TooManyReminders)?;
        self.reminders.remove(place);
        Ok(())
    }
}

impl RecordsFile {
    pub(in crate::records) fn list_reminders(
        &self,
        workspace: Id,
    ) -> Result<Vec<Reminder>, RecordError> {
        self.within_reminders(workspace, |document| {
            Ok(std::mem::take(&mut document.reminders))
        })
    }

    pub(in crate::records) fn create_reminder(
        &self,
        workspace: Id,
        id: Id,
        details: ReminderDetails,
    ) -> Result<Reminder, RecordError> {
        self.within_reminders(workspace, |document| {
            if let Some(reminder) = document.reminders.iter().find(|r| r.id == id) {
                return Ok(reminder.clone());
            }
            document.make_room()?;
            let now = OffsetDateTime::now_utc();
            let reminder = Reminder {
                id,
                revision: 1,
                details,
                done_at: None,
                created_at: now,
                updated_at: now,
            };
            document.reminders.push(reminder.clone());
            self.write_reminders(workspace, document)?;
            Ok(reminder)
        })
    }

    pub(in crate::records) fn change_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ReminderDetails,
        is_done: bool,
    ) -> Result<Reminder, RecordError> {
        self.within_reminders(workspace, |document| {
            let place = document.place_at(id, revision)?;
            let reminder = &mut document.reminders[place];
            let now = OffsetDateTime::now_utc();
            reminder.revision += 1;
            reminder.details = details;
            reminder.done_at = is_done.then(|| reminder.done_at.unwrap_or(now));
            reminder.updated_at = now;
            let changed = reminder.clone();
            self.write_reminders(workspace, document)?;
            Ok(changed)
        })
    }

    pub(in crate::records) fn delete_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.within_reminders(workspace, |document| {
            let place = document.place_at(id, revision)?;
            document.reminders.remove(place);
            self.write_reminders(workspace, document)
        })
    }

    pub(super) fn reminders_path(&self, workspace: Id) -> PathBuf {
        (self.path.with_file_name(FOLDER)).join(format!("{workspace}.json"))
    }

    /// Gives `work` the reminders of a workspace that must exist, while nothing else reads or writes them.
    fn within_reminders<T>(
        &self,
        workspace: Id,
        work: impl FnOnce(&mut Document) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.within(workspace, |_| {
            let read = local::read::<Document>(&self.reminders_path(workspace), VERSION);
            let mut document = read
                .map_err(|error| match error.into() {
                    RecordError::Damaged(place) => RecordError::RemindersDamaged(place),
                    other => other,
                })?
                .unwrap_or_default();
            work(&mut document)
        })
    }

    fn write_reminders(&self, workspace: Id, document: &mut Document) -> Result<(), RecordError> {
        document.version = VERSION;
        Ok(local::write(&self.reminders_path(workspace), document)?)
    }
}
