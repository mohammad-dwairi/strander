use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::values::Id;

/// Something that a person pinned to a home page, so that it is there whether or not it was opened last.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Pin {
    /// The item or the tracker itself.
    #[ts(type = "string")]
    pub id: Id,
    /// The project that it is in, or nothing for the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    pub kind: PinnedKind,
    /// Its name, as it is now.
    pub title: String,
}

/// What can be pinned.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum PinnedKind {
    Plan,
    Document,
    Canvas,
    Page,
    Scratch,
    Tracker,
}

/// The home page that something is pinned to: Home, or that of its own project. It can be on both.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum PinPage {
    Home,
    Project,
}
