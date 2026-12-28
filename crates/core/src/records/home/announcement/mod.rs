//! The announcements of each project and of each workspace itself.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line, Text};
use crate::records::database::changes::AppName;
pub(in crate::records) use store::{delete, find, remove_all_of, save};

/// The most announcements on one home page. All of them are always in sight there, so there are few.
pub const MOST_ANNOUNCEMENTS: usize = 6;

/// What everybody in a project or in a workspace should see first, at the top of its home page, until somebody deletes it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Announcement {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub details: AnnouncementDetails,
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

/// What an announcement says.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct AnnouncementDetails {
    #[ts(type = "string")]
    pub title: Line<120>,
    /// The rest of it, as plain text. It can be empty.
    #[ts(type = "string")]
    pub text: Text<1000>,
}
