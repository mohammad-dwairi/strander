//! The reminders, which are in Personal.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{Records, Reminder, ReminderDetails};
use tauri::{AppHandle, Manager, Runtime, State};
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::notifications::{self, Notifications};

/// The workspace whose reminders are read.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct RemindersOfWorkspace {
    #[ts(type = "string")]
    workspace_id: Id,
}

/// A reminder to create. The page makes the id and keeps it for another try, so one intent makes one reminder.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewReminder {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    id: Id,
    details: ReminderDetails,
}

/// What a reminder says from now on and whether it is done, and the revision that this was decided on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ReminderChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: ReminderDetails,
    is_done: bool,
}

/// A reminder to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ReminderDeletion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every reminder of a workspace, the oldest first.
#[tauri::command]
pub async fn list_reminders(
    records: State<'_, Records>,
    args: Checked<RemindersOfWorkspace>,
) -> Result<Vec<Reminder>, CommandError> {
    let Checked(args) = args;
    Ok(records.list_reminders(args.workspace_id).await?)
}

/// Creates a reminder, or gives the one that has the id already.
#[tauri::command]
pub async fn create_reminder<R: Runtime>(
    app: AppHandle<R>,
    records: State<'_, Records>,
    args: Checked<NewReminder>,
) -> Result<Reminder, CommandError> {
    let Checked(args) = args;
    let created = records
        .create_reminder(args.workspace_id, args.id, args.details)
        .await?;
    note(&app, &created);
    Ok(created)
}

/// Replaces what a reminder says and whether it is done.
#[tauri::command]
pub async fn change_reminder<R: Runtime>(
    app: AppHandle<R>,
    records: State<'_, Records>,
    args: Checked<ReminderChange>,
) -> Result<Reminder, CommandError> {
    let Checked(args) = args;
    let change = records.change_reminder(
        args.workspace_id,
        args.id,
        args.revision,
        args.details,
        args.is_done,
    );
    let changed = change.await?;
    note(&app, &changed);
    Ok(changed)
}

/// Deletes a reminder for good.
#[tauri::command]
pub async fn delete_reminder(
    notifications: State<'_, Notifications>,
    records: State<'_, Records>,
    args: Checked<ReminderDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    records
        .delete_reminder(args.workspace_id, args.id, args.revision)
        .await?;
    notifications.look_again();
    Ok(())
}

/// Has a reminder of the person notify them. The first one is the moment to ask whether Strander may.
fn note<R: Runtime>(app: &AppHandle<R>, reminder: &Reminder) {
    app.state::<Notifications>().look_again();
    if reminder.done_at.is_none() {
        notifications::ask_when_new(app, |wants| wants.reminders);
    }
}
