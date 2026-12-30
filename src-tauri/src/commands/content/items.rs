//! The items of a project or of a workspace itself, and the links between them.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{Item, ItemDetails, ItemSummary, RecentItem, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::system::dialogs::{Files, Wanted};

/// The place whose items are read: a project, or the workspace itself when `projectId` is null. The field is never left
/// out, here and below, so that a project that was forgotten is not taken for the workspace.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemsOfPlace {
    #[ts(type = "string")]
    pub(super) workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub(super) project_id: Option<Id>,
}

/// How many of the items that were changed last are read, and of which project. It is null for all of the workspace.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct RecentItems {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    most: u8,
}

/// One item of a place.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemOfPlace {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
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
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    /// Null for the top level.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    folder_id: Option<Id>,
    details: ItemDetails,
}

/// Where a page goes that is made of a file. The person says which one, in a dialog of the system.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PageToImport {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    /// Null for the top level.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    folder_id: Option<Id>,
}

/// What an item says from now on, and the revision it was written on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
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
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Where an item goes: into a folder of its place, or to the top level when `folderId` is null.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemMove {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    folder_id: Option<Id>,
    /// What it goes right before there, or after everything when it is null.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    before_id: Option<Id>,
}

/// Two items of a place, in either order.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemLink {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    other_id: Id,
}

/// Every item of a place without what is written in it, the oldest first.
#[tauri::command]
pub async fn list_items(
    records: State<'_, Records>,
    args: Checked<ItemsOfPlace>,
) -> Result<Vec<ItemSummary>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_items(args.workspace_id, args.project_id)
        .await?)
}

/// The `most` items of a project or of a whole workspace that were changed last, the last one first.
#[tauri::command]
pub async fn list_recent_items(
    records: State<'_, Records>,
    args: Checked<RecentItems>,
) -> Result<Vec<RecentItem>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_recent_items(args.workspace_id, args.project_id, usize::from(args.most))
        .await?)
}

/// One item, whole.
#[tauri::command]
pub async fn read_item(
    records: State<'_, Records>,
    args: Checked<ItemOfPlace>,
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
        .create_item(
            args.workspace_id,
            args.project_id,
            args.id,
            args.folder_id,
            args.details,
        )
        .await?)
}

/// Lets the person choose a file of HTML and creates a page of it, or gives nothing when they choose none.
#[tauri::command]
pub async fn import_page(
    records: State<'_, Records>,
    files: State<'_, Files>,
    args: Checked<PageToImport>,
) -> Result<Option<Item>, CommandError> {
    let Checked(args) = args;
    let (workspace, project) = (args.workspace_id, args.project_id);
    // Refused before the person chooses in vain.
    records.list_items(workspace, project).await?;
    let Some(file) = files.choose(Wanted::Page).await.into_iter().next() else {
        return Ok(None);
    };
    let details = records.read_page_file(file).await?;
    Ok(Some(
        records
            .create_item(workspace, project, args.id, args.folder_id, details)
            .await?,
    ))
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

/// Puts an item into a folder, or takes it out of all.
#[tauri::command]
pub async fn move_item(
    records: State<'_, Records>,
    args: Checked<ItemMove>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .move_item(
            args.workspace_id,
            args.project_id,
            args.id,
            args.folder_id,
            args.before_id,
        )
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
