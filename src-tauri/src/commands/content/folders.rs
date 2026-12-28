//! The folders that a person makes in a project or in a workspace itself.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{Destination, Folder, Records};
use tauri::State;
use ts_rs::TS;

use super::items::ItemsOfPlace;
use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// A folder to create, at the top level when `parentId` is null. The page makes the id and keeps it for "Try again", so one
/// intent makes one folder.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewFolder {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    parent_id: Option<Id>,
    #[ts(type = "string")]
    name: Line<80>,
}

/// A folder's new name, and the revision it was typed on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct FolderChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    #[ts(type = "string")]
    name: Line<80>,
}

/// Where a folder goes: into another one, or to the top level when `parentId` is null.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct FolderMove {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    parent_id: Option<Id>,
    /// What it goes right before there, or after everything when it is null.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    before_id: Option<Id>,
}

/// An item or a folder that goes out of its place into another project or workspace.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct MoveElsewhere {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    to: Destination,
}

/// What is put into the order of its names: what is in a folder, or at the top level when `id` is null.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct FolderSort {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    id: Option<Id>,
}

/// A folder to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct FolderDeletion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every folder of a place, at any depth, the oldest first.
#[tauri::command]
pub async fn list_folders(
    records: State<'_, Records>,
    args: Checked<ItemsOfPlace>,
) -> Result<Vec<Folder>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_folders(args.workspace_id, args.project_id)
        .await?)
}

/// Creates a folder, or gives the one that has the id already.
#[tauri::command]
pub async fn create_folder(
    records: State<'_, Records>,
    args: Checked<NewFolder>,
) -> Result<Folder, CommandError> {
    let Checked(args) = args;
    Ok(records
        .create_folder(
            args.workspace_id,
            args.project_id,
            args.id,
            args.parent_id,
            args.name,
        )
        .await?)
}

/// Renames a folder.
#[tauri::command]
pub async fn change_folder(
    records: State<'_, Records>,
    args: Checked<FolderChange>,
) -> Result<Folder, CommandError> {
    let Checked(args) = args;
    Ok(records
        .change_folder(
            args.workspace_id,
            args.project_id,
            args.id,
            args.revision,
            args.name,
        )
        .await?)
}

/// Puts a folder, with all that is in it, into another one or at the top level.
#[tauri::command]
pub async fn move_folder(
    records: State<'_, Records>,
    args: Checked<FolderMove>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .move_folder(
            args.workspace_id,
            args.project_id,
            args.id,
            args.parent_id,
            args.before_id,
        )
        .await?)
}

/// Moves an item, or a folder with all that is in it, into another project or workspace.
#[tauri::command]
pub async fn move_elsewhere(
    records: State<'_, Records>,
    args: Checked<MoveElsewhere>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .move_elsewhere(args.workspace_id, args.project_id, args.id, args.to)
        .await?)
}

/// Puts what is in a folder into the order of its names.
#[tauri::command]
pub async fn sort_folder(
    records: State<'_, Records>,
    args: Checked<FolderSort>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .sort_folder(args.workspace_id, args.project_id, args.id)
        .await?)
}

/// Deletes a folder. What is in it moves to where the folder was.
#[tauri::command]
pub async fn delete_folder(
    records: State<'_, Records>,
    args: Checked<FolderDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_folder(args.workspace_id, args.project_id, args.id, args.revision)
        .await?)
}
