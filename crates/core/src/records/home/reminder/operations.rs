use super::{Reminder, ReminderDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Every reminder of `workspace`, the oldest first, with the ones that are done.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_reminders(&self, workspace: Id) -> Result<Vec<Reminder>, RecordError> {
        self.on_disk(move |store| store.list_reminders(workspace))
            .await
    }

    /// Creates the reminder `id`. A second call with the same ids gives the reminder that is there. When there are
    /// [`MOST_REMINDERS`](super::MOST_REMINDERS), the one that was done first goes for it.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, when it has [`MOST_REMINDERS`](super::MOST_REMINDERS) of which none is done, and when the
    /// records cannot be read or written.
    pub async fn create_reminder(
        &self,
        workspace: Id,
        id: Id,
        details: ReminderDetails,
    ) -> Result<Reminder, RecordError> {
        self.on_disk(move |store| store.create_reminder(workspace, id, details))
            .await
    }

    /// Replaces what the reminder `id` says and whether it is done, when it still is at `revision`. One that stays done
    /// keeps the moment.
    ///
    /// # Errors
    ///
    /// Fails when the reminder does not exist in the workspace or was changed since, and when the records cannot be read
    /// or written.
    pub async fn change_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ReminderDetails,
        is_done: bool,
    ) -> Result<Reminder, RecordError> {
        self.on_disk(move |store| store.change_reminder(workspace, id, revision, details, is_done))
            .await
    }

    /// Deletes the reminder `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_reminder`] does.
    pub async fn delete_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_reminder(workspace, id, revision))
            .await
    }
}
