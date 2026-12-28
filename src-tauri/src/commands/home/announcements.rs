//! The announcements on the home page of a project, or of a workspace itself.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{Announcement, AnnouncementDetails, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// The home page whose announcements are read: that of a project, or of the workspace itself without one.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AnnouncementsOfPlace {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
}

/// An announcement to create. The page makes the id and keeps it for another try, so one intent makes one announcement.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewAnnouncement {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    details: AnnouncementDetails,
}

/// What an announcement says from now on, and the revision that this was decided on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AnnouncementChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: AnnouncementDetails,
}

/// An announcement to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AnnouncementDeletion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every announcement of that place, the newest first.
#[tauri::command]
pub async fn list_announcements(
    records: State<'_, Records>,
    args: Checked<AnnouncementsOfPlace>,
) -> Result<Vec<Announcement>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_announcements(args.workspace_id, args.project_id)
        .await?)
}

/// Creates an announcement, or gives the one that has the id already.
#[tauri::command]
pub async fn create_announcement(
    records: State<'_, Records>,
    args: Checked<NewAnnouncement>,
) -> Result<Announcement, CommandError> {
    let Checked(args) = args;
    Ok(records
        .create_announcement(args.workspace_id, args.project_id, args.id, args.details)
        .await?)
}

/// Replaces what an announcement says.
#[tauri::command]
pub async fn change_announcement(
    records: State<'_, Records>,
    args: Checked<AnnouncementChange>,
) -> Result<Announcement, CommandError> {
    let Checked(args) = args;
    let change = records.change_announcement(
        args.workspace_id,
        args.project_id,
        args.id,
        args.revision,
        args.details,
    );
    Ok(change.await?)
}

/// Deletes an announcement for good.
#[tauri::command]
pub async fn delete_announcement(
    records: State<'_, Records>,
    args: Checked<AnnouncementDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_announcement(args.workspace_id, args.project_id, args.id, args.revision)
        .await?)
}
