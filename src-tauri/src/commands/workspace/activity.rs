//! What was done in a workspace, and by whom.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{Activity, ChangedText, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// How much of what was done is listed.
const MOST: usize = 100;

/// The workspace, or one project of it, whose activity is read.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ActivityIn {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
}

#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ChangeRef {
    #[ts(type = "string")]
    workspace_id: Id,
    id: u32,
}

/// What was done, the last first.
#[tauri::command]
pub async fn list_activity(
    records: State<'_, Records>,
    args: Checked<ActivityIn>,
) -> Result<Vec<Activity>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_activity(args.workspace_id, args.project_id, MOST)
        .await?)
}

/// The text before and after a change, or nothing when it changed none.
#[tauri::command]
pub async fn read_change(
    records: State<'_, Records>,
    args: Checked<ChangeRef>,
) -> Result<Option<ChangedText>, CommandError> {
    let Checked(args) = args;
    Ok(records.read_change(args.workspace_id, args.id).await?)
}

/// Takes a change back, as long as what it changed is still as it left it.
#[tauri::command]
pub async fn undo_change(
    records: State<'_, Records>,
    args: Checked<ChangeRef>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records.undo_change(args.workspace_id, args.id).await?)
}
