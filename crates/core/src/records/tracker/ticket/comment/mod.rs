//! What was said about a ticket.

mod operations;
mod store;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::Id;
use crate::records::database::changes::AppName;
use crate::records::people::CommentText;
pub(in crate::records) use store::{find, remove, save};
pub(super) use store::{of_ticket, remove_all_of};

/// The most comments a ticket has.
pub const MOST_COMMENTS: usize = 1000;

/// What somebody said about a ticket.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Comment {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    /// Who wrote it: the person who uses this Mac, or an app that they let write here.
    #[ts(type = "string")]
    pub author_id: Id,
    /// The name of that app, or nothing for the person.
    #[ts(type = "string | null")]
    pub author_app: Option<AppName>,
    #[ts(type = "string")]
    pub text: CommentText,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}
