//! What is pinned to the home page of a project, or to Home.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{Pin, PinPage, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// The home page whose pins are read: that of a project, or Home without one.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PinsOfPlace {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
}

/// Whether an item or a tracker is on a home page from now on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PinChoice {
    #[ts(type = "string")]
    workspace_id: Id,
    /// The project that it is in, or nothing for the workspace itself.
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    page: PinPage,
    is_pinned: bool,
}

/// What is pinned there, in the order in which it was.
#[tauri::command]
pub async fn list_pins(
    records: State<'_, Records>,
    args: Checked<PinsOfPlace>,
) -> Result<Vec<Pin>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_pins(args.workspace_id, args.project_id)
        .await?)
}

/// Pins something to a home page, or takes it from there.
#[tauri::command]
pub async fn set_pin(
    records: State<'_, Records>,
    args: Checked<PinChoice>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let pin = records.set_pin(
        args.workspace_id,
        args.project_id,
        args.id,
        args.page,
        args.is_pinned,
    );
    Ok(pin.await?)
}
