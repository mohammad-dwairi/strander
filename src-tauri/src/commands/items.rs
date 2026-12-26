//! The items of a project: its plans and notes, and the links between them.

use rover_core::records::{Item, ItemDetails, ItemSummary, Records};
use rover_core::values::Id;
use serde::Deserialize;
use tauri::State;
use ts_rs::TS;

use super::arguments::Checked;
use super::error::CommandError;

/// The project whose items are read.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemsOfProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
}

/// One item of a project.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemOfProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
}

/// An item to create. The page makes the id and keeps it for "Try again", so one intent makes one item.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewItem {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    details: ItemDetails,
}

/// What an item says from now on, and the revision it was written on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: ItemDetails,
}

/// An item to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemDeletion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Two items of a project, in either order.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemLink {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    other_id: Id,
}

/// Every item of a project without what is written in it, the oldest first.
#[tauri::command]
pub async fn list_items(
    records: State<'_, Records>,
    args: Checked<ItemsOfProject>,
) -> Result<Vec<ItemSummary>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_items(args.workspace_id, args.project_id)
        .await?)
}

/// One item, whole.
#[tauri::command]
pub async fn read_item(
    records: State<'_, Records>,
    args: Checked<ItemOfProject>,
) -> Result<Item, CommandError> {
    let Checked(args) = args;
    Ok(records
        .read_item(args.workspace_id, args.project_id, args.id)
        .await?)
}

/// Creates an item, or gives the one that has the id already.
#[tauri::command]
pub async fn create_item(
    records: State<'_, Records>,
    args: Checked<NewItem>,
) -> Result<Item, CommandError> {
    let Checked(args) = args;
    Ok(records
        .create_item(args.workspace_id, args.project_id, args.id, args.details)
        .await?)
}

/// Replaces what an item says.
#[tauri::command]
pub async fn change_item(
    records: State<'_, Records>,
    args: Checked<ItemChange>,
) -> Result<Item, CommandError> {
    let Checked(args) = args;
    let change = records.change_item(
        args.workspace_id,
        args.project_id,
        args.id,
        args.revision,
        args.details,
    );
    Ok(change.await?)
}

/// Deletes an item and its links for good.
#[tauri::command]
pub async fn delete_item(
    records: State<'_, Records>,
    args: Checked<ItemDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_item(args.workspace_id, args.project_id, args.id, args.revision)
        .await?)
}

/// Links two items to each other.
#[tauri::command]
pub async fn link_items(
    records: State<'_, Records>,
    args: Checked<ItemLink>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .link_items(args.workspace_id, args.project_id, args.id, args.other_id)
        .await?)
}

/// Takes away the link between two items.
#[tauri::command]
pub async fn unlink_items(
    records: State<'_, Records>,
    args: Checked<ItemLink>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .unlink_items(args.workspace_id, args.project_id, args.id, args.other_id)
        .await?)
}
