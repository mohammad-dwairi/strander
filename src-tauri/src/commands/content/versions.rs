//! The versions of a document.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{DocumentAt, Item, Records, VersionText, Versions};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// A document, by its place.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneDocument {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
}

impl From<OneDocument> for DocumentAt {
    fn from(document: OneDocument) -> Self {
        Self {
            workspace: document.workspace_id,
            project: document.project_id,
            id: document.id,
        }
    }
}

/// One version of a document, by its number.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneVersion {
    document: OneDocument,
    number: u32,
}

/// What a document says at `revision` as a version, perhaps with a name.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct VersionToSave {
    document: OneDocument,
    revision: u32,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    name: Option<Line<120>>,
}

/// The version to go back to, and the revision of the document that the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct WayBack {
    document: OneDocument,
    revision: u32,
    number: u32,
}

/// Every version of a document without its text, the last one first.
#[tauri::command]
pub async fn list_versions(
    records: State<'_, Records>,
    args: Checked<OneDocument>,
) -> Result<Versions, CommandError> {
    let Checked(args) = args;
    Ok(records.list_versions(args.into()).await?)
}

/// What a document said at a version.
#[tauri::command]
pub async fn read_version(
    records: State<'_, Records>,
    args: Checked<OneVersion>,
) -> Result<VersionText, CommandError> {
    let Checked(args) = args;
    Ok(records
        .read_version(args.document.into(), args.number)
        .await?)
}

/// Makes what a document says a version.
#[tauri::command]
pub async fn save_version(
    records: State<'_, Records>,
    args: Checked<VersionToSave>,
) -> Result<Versions, CommandError> {
    let Checked(args) = args;
    Ok(records
        .save_version(args.document.into(), args.revision, args.name)
        .await?)
}

/// Lets a document say again what it said at a version.
#[tauri::command]
pub async fn go_back_to_version(
    records: State<'_, Records>,
    args: Checked<WayBack>,
) -> Result<Item, CommandError> {
    let Checked(args) = args;
    Ok(records
        .go_back_to_version(args.document.into(), args.revision, args.number)
        .await?)
}

/// Notes that the person looked at the versions of a document until this one.
#[tauri::command]
pub async fn note_versions_seen(
    records: State<'_, Records>,
    args: Checked<OneVersion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .note_versions_seen(args.document.into(), args.number)
        .await?)
}
