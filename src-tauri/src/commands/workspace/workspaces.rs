//! The person's workspaces.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{LastSaved, Records, Workspace};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::error::CommandError;

/// A workspace to create. The page makes the id and keeps it for "Try again", so one intent makes one workspace.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewWorkspace {
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    name: Line<80>,
    #[ts(type = "string | null")]
    initials: Option<Line<2>>,
}

/// The name and the letters of a workspace from now on, and the revision they were written on.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct WorkspaceChange {
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    #[ts(type = "string")]
    name: Line<80>,
    #[ts(type = "string | null")]
    initials: Option<Line<2>>,
}

/// The workspace to ask about.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct SavedInWorkspace {
    #[ts(type = "string")]
    workspace_id: Id,
}

/// Every workspace, the oldest first.
#[tauri::command]
pub async fn list_workspaces(
    records: State<'_, Records>,
    args: Checked<NoArguments>,
) -> Result<Vec<Workspace>, CommandError> {
    let Checked(NoArguments {}) = args;
    Ok(records.list_workspaces().await?)
}

/// Creates a workspace, or gives the one that has the id already.
#[tauri::command]
pub async fn create_workspace(
    records: State<'_, Records>,
    args: Checked<NewWorkspace>,
) -> Result<Workspace, CommandError> {
    let Checked(NewWorkspace { id, name, initials }) = args;
    Ok(records.create_workspace(id, name, initials).await?)
}

/// Gives a workspace another name, or other letters.
#[tauri::command]
pub async fn change_workspace(
    records: State<'_, Records>,
    args: Checked<WorkspaceChange>,
) -> Result<Workspace, CommandError> {
    let Checked(WorkspaceChange {
        id,
        revision,
        name,
        initials,
    }) = args;
    Ok(records
        .change_workspace(id, revision, name, initials)
        .await?)
}

/// When an item of a workspace was last saved, in whichever of its projects.
#[tauri::command]
pub async fn read_last_saved(
    records: State<'_, Records>,
    args: Checked<SavedInWorkspace>,
) -> Result<LastSaved, CommandError> {
    let Checked(SavedInWorkspace { workspace_id }) = args;
    Ok(records.last_saved(workspace_id).await?)
}
