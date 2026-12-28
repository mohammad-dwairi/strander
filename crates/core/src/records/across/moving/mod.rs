//! Out of its place into another one: an item or a folder goes to another project, or to another workspace.

mod operations;
mod store;

use serde::Deserialize;
use ts_rs::TS;

use crate::foundation::values::Id;

/// Where an item or a folder is moved to when it leaves its place: a project or a workspace itself, and there a folder or the
/// top level.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Destination {
    #[ts(type = "string")]
    pub workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub folder_id: Option<Id>,
}
