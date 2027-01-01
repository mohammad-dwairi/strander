//! Which places are open to AI apps: each project by itself, and what belongs to no project of a workspace. What is not open is
//! closed, and no app is told that it is there.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::foundation::values::Id;
pub(in crate::records) use store::{OPEN, close, has_open, is_open, open, opens_new};

/// What AI apps can use, whichever app it is.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AiAccess {
    /// Whether a project that is created later is open, unless the person says otherwise of it. One in Personal never is.
    pub opens_new: bool,
    /// Every place, by workspace: first what belongs to none of its projects, and then these.
    pub places: Vec<PlaceForAi>,
}

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PlaceForAi {
    #[ts(type = "string")]
    pub workspace_id: Id,
    /// Nothing for what belongs to no project.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    pub is_open: bool,
}

impl AiAccess {
    /// Whether this place is there and open.
    pub fn is_open(&self, workspace: Id, project: Option<Id>) -> bool {
        (self.places.iter()).any(|place| {
            place.is_open && (place.workspace_id, place.project_id) == (workspace, project)
        })
    }
}

/// A place that the person opens or closes.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PlaceToOpen {
    #[ts(type = "string")]
    pub workspace_id: Id,
    /// Nothing for what belongs to no project.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
}
