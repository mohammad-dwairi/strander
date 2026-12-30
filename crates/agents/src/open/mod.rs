//! What the person has open, as the page of each window tells it.

mod windows;

use serde::Deserialize;
use strander_core::foundation::values::{Id, Way};
use ts_rs::TS;

pub(crate) use windows::OpenWindows;

/// What the person has open in one window, which the page tells while apps can connect. An agent is told of it when it asks, so
/// that "this file" means the same to both.
#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OpenNow {
    #[ts(type = "string")]
    pub workspace_id: Id,
    /// Nothing for the workspace itself.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    /// The item, the tracker or the ticket on screen.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub record_id: Option<Id>,
    /// The codebase that is open in the project.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub codebase_id: Option<Id>,
    /// The file on screen, which is in that codebase.
    #[serde(deserialize_with = "Option::deserialize")]
    pub file: Option<OpenFile>,
    /// The pull request on screen.
    #[serde(deserialize_with = "Option::deserialize")]
    pub pull_request: Option<OpenPullRequest>,
}

#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OpenPullRequest {
    #[ts(type = "string")]
    pub codebase_id: Id,
    pub number: u32,
}

/// A file with the lines that are selected in it, from 1.
#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OpenFile {
    #[ts(type = "string")]
    pub path: Way,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "[number, number] | null")]
    pub lines: Option<(u32, u32)>,
}
