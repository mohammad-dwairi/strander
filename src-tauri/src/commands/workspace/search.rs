//! What was written in Strander, found by its words.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{FoundRecord, FoundRecords, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// How many of each kind are listed.
const MOST: usize = 100;

/// Words to look for in a workspace, or in one project of it.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct RecordSearch {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    sought: Line<200>,
}

/// The projects, items, trackers and tickets that have all of the words.
#[tauri::command]
pub async fn find_records(
    records: State<'_, Records>,
    args: Checked<RecordSearch>,
) -> Result<FoundRecords, CommandError> {
    let Checked(args) = args;
    Ok(records
        .search_in(args.workspace_id, args.project_id, args.sought, MOST)
        .await?)
}

/// What a link in a text names: a project, an item, a tracker or a ticket.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct RecordOfWorkspace {
    /// The workspace of the text. What another one has is not found.
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    id: Id,
}

/// Where a record is and what it is called by now, or nothing when there is none.
#[tauri::command]
pub async fn look_up_record(
    records: State<'_, Records>,
    args: Checked<RecordOfWorkspace>,
) -> Result<Option<FoundRecord>, CommandError> {
    let Checked(args) = args;
    Ok(records.look_up(args.workspace_id, args.id).await?)
}
