//! The pinned notes on the home page of a project, or of a workspace itself.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{PinnedNote, PinnedNoteDetails, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// The home page whose pinned notes are read: that of a project, or of the workspace itself without one.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PinnedNotesOfPlace {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
}

/// A pinned note to create. The page makes the id and keeps it for another try, so one intent makes one pinned note.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewPinnedNote {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    details: PinnedNoteDetails,
}

/// What a pinned note says from now on, and the revision that this was decided on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PinnedNoteChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: PinnedNoteDetails,
}

/// A pinned note to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PinnedNoteDeletion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every pinned note of that place, the newest first.
#[tauri::command]
pub async fn list_pinned_notes(
    records: State<'_, Records>,
    args: Checked<PinnedNotesOfPlace>,
) -> Result<Vec<PinnedNote>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_pinned_notes(args.workspace_id, args.project_id)
        .await?)
}

/// Creates a pinned note, or gives the one that has the id already.
#[tauri::command]
pub async fn create_pinned_note(
    records: State<'_, Records>,
    args: Checked<NewPinnedNote>,
) -> Result<PinnedNote, CommandError> {
    let Checked(args) = args;
    Ok(records
        .create_pinned_note(args.workspace_id, args.project_id, args.id, args.details)
        .await?)
}

/// Replaces what a pinned note says.
#[tauri::command]
pub async fn change_pinned_note(
    records: State<'_, Records>,
    args: Checked<PinnedNoteChange>,
) -> Result<PinnedNote, CommandError> {
    let Checked(args) = args;
    let change = records.change_pinned_note(
        args.workspace_id,
        args.project_id,
        args.id,
        args.revision,
        args.details,
    );
    Ok(change.await?)
}

/// Deletes a pinned note for good.
#[tauri::command]
pub async fn delete_pinned_note(
    records: State<'_, Records>,
    args: Checked<PinnedNoteDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_pinned_note(args.workspace_id, args.project_id, args.id, args.revision)
        .await?)
}
