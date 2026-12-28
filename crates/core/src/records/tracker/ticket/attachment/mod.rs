//! The files that are attached to tickets. The database says what each is, and Strander's own copy of its bytes is in the
//! folder `attachments` beside it, under the id alone: no name that somebody gave a file is ever a path here.
//!
//! A copy is complete before the database knows of it, and it goes only once the database has forgotten it. Whatever
//! happens to the app between the two leaves a file too many and never one too few.

mod copies;
mod file;
mod operations;
mod store;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line};
pub(in crate::records) use copies::{remove_deleted, tidy};
pub(super) use store::{of_ticket, remove_all_of};

/// The most files that are attached to a ticket.
pub const MOST_ATTACHMENTS: usize = 50;

/// The most bytes of an attached file, 100 MB.
pub const MOST_BYTES: u32 = 100_000_000;

/// A file that a person attached to a ticket. Strander has a copy of it, so the one that they chose can change or go.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Attachment {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub name: Line<255>,
    /// Whether an app can be given it to open. Any other one can only be saved.
    pub can_open: bool,
    /// In bytes.
    pub size: u32,
    #[ts(type = "string")]
    pub author_id: Id,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
}
