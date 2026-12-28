//! The trackers of a project, with their columns and their sprints.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{
    Board, Records, Sprint, SprintDetails, Tracker, TrackerAt, TrackerDetails, TrackerKey,
    TrackerSummary,
};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// The project whose trackers to list.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TrackersOfProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
}

/// A tracker to read.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneTracker {
    tracker: TrackerAt,
}

/// A tracker to create. The page makes its id and keeps it for another try, so one intent makes one tracker.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewTracker {
    tracker: TrackerAt,
    #[ts(type = "string")]
    key: TrackerKey,
    details: TrackerDetails,
}

/// What a tracker is called from now on and whether it uses sprints, and the revision that this was decided on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TrackerChange {
    tracker: TrackerAt,
    revision: u32,
    details: TrackerDetails,
}

/// The new name of a column.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ColumnName {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    name: Line<40>,
}

/// A tracker to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TrackerDeletion {
    tracker: TrackerAt,
    revision: u32,
}

/// A sprint to plan. The page makes the id.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewSprint {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    details: SprintDetails,
}

/// What a person says of a sprint from now on, and the revision that this was decided on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct SprintChange {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: SprintDetails,
}

/// A sprint to finish.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct SprintEnd {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    /// The sprint that takes what is not done. Null for the backlog.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    next_id: Option<Id>,
}

/// A sprint to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct SprintDeletion {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every tracker of a project, the oldest first.
#[tauri::command]
pub async fn list_trackers(
    records: State<'_, Records>,
    args: Checked<TrackersOfProject>,
) -> Result<Vec<TrackerSummary>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_trackers(args.workspace_id, args.project_id)
        .await?)
}

/// A tracker with its sprints and its tickets.
#[tauri::command]
pub async fn read_board(
    records: State<'_, Records>,
    args: Checked<OneTracker>,
) -> Result<Board, CommandError> {
    let Checked(args) = args;
    Ok(records.read_board(args.tracker).await?)
}

/// Creates a tracker, or gives the one that has the id already.
#[tauri::command]
pub async fn create_tracker(
    records: State<'_, Records>,
    args: Checked<NewTracker>,
) -> Result<Tracker, CommandError> {
    let Checked(args) = args;
    Ok(records
        .create_tracker(args.tracker, args.key, args.details)
        .await?)
}

/// Replaces the details of a tracker.
#[tauri::command]
pub async fn change_tracker(
    records: State<'_, Records>,
    args: Checked<TrackerChange>,
) -> Result<Tracker, CommandError> {
    let Checked(args) = args;
    Ok(records
        .change_tracker(args.tracker, args.revision, args.details)
        .await?)
}

/// Gives a column another name.
#[tauri::command]
pub async fn rename_column(
    records: State<'_, Records>,
    args: Checked<ColumnName>,
) -> Result<Tracker, CommandError> {
    let Checked(args) = args;
    Ok(records
        .rename_column(args.tracker, args.id, args.name)
        .await?)
}

/// Deletes a tracker with all of its tickets for good.
#[tauri::command]
pub async fn delete_tracker(
    records: State<'_, Records>,
    args: Checked<TrackerDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records.delete_tracker(args.tracker, args.revision).await?)
}

/// Plans a sprint, or gives the one that has the id already.
#[tauri::command]
pub async fn create_sprint(
    records: State<'_, Records>,
    args: Checked<NewSprint>,
) -> Result<Sprint, CommandError> {
    let Checked(args) = args;
    Ok(records
        .create_sprint(args.tracker, args.id, args.details)
        .await?)
}

/// Replaces the goal and the days of a sprint.
#[tauri::command]
pub async fn change_sprint(
    records: State<'_, Records>,
    args: Checked<SprintChange>,
) -> Result<Sprint, CommandError> {
    let Checked(args) = args;
    Ok(records
        .change_sprint(args.tracker, args.id, args.revision, args.details)
        .await?)
}

/// Starts a sprint with these details.
#[tauri::command]
pub async fn start_sprint(
    records: State<'_, Records>,
    args: Checked<SprintChange>,
) -> Result<Sprint, CommandError> {
    let Checked(args) = args;
    Ok(records
        .start_sprint(args.tracker, args.id, args.revision, args.details)
        .await?)
}

/// Finishes the sprint that runs.
#[tauri::command]
pub async fn finish_sprint(
    records: State<'_, Records>,
    args: Checked<SprintEnd>,
) -> Result<Sprint, CommandError> {
    let Checked(args) = args;
    Ok(records
        .finish_sprint(args.tracker, args.id, args.next_id)
        .await?)
}

/// Deletes a sprint that was not started. Its tickets go back to the backlog.
#[tauri::command]
pub async fn delete_sprint(
    records: State<'_, Records>,
    args: Checked<SprintDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_sprint(args.tracker, args.id, args.revision)
        .await?)
}
