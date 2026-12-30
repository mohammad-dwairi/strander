//! The pinned notes of each project and of each workspace itself.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line, Text};
use crate::records::database::changes::AppName;
pub(in crate::records) use store::{delete, find, remove_all_of, save};

/// The most pinned notes on one home page. All of them are always in sight there, so there are few.
pub const MOST_PINNED_NOTES: usize = 6;

/// What the person wants to see first in a project or in a workspace, at the top of its home page, until they delete it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PinnedNote {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub details: PinnedNoteDetails,
    /// Who wrote it first.
    #[ts(type = "string")]
    pub author_id: Id,
    /// The app that wrote it, or nothing for a person.
    #[ts(type = "string | null")]
    pub author_app: Option<AppName>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// What a pinned note says.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PinnedNoteDetails {
    #[ts(type = "string")]
    pub title: Line<120>,
    /// The rest of it, as plain text. It can be empty.
    #[ts(type = "string")]
    pub text: Text<1000>,
}
