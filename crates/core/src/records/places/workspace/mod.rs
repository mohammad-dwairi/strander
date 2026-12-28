//! The workspaces, among them Personal.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line};
pub(in crate::records) use store::{check, check_personal, insert, note_saved};

/// The most workspaces Strander keeps.
pub const MOST_WORKSPACES: usize = 50;

/// A workspace as it is kept, and as the page gets it. Every project is in exactly one, and nothing is shared between
/// two. Everybody has the one that is called Personal, which is theirs alone, and any number of others.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Workspace {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    #[ts(type = "string")]
    pub name: Line<80>,
    /// Whether it is Personal. It keeps its name, and scratches and reminders are in it alone. The files of an older Strander
    /// do not say it, because there was none.
    #[serde(default)]
    pub is_personal: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// When an item of a workspace was last saved, or nothing when none ever was.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct LastSaved {
    #[serde(with = "time::serde::rfc3339::option")]
    #[ts(type = "string | null")]
    pub at: Option<OffsetDateTime>,
}
