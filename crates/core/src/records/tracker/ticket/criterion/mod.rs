//! What has to be true before a ticket is done.

mod operations;
mod store;

use serde::Serialize;
use ts_rs::TS;

use crate::foundation::values::{Id, Line};
pub(in crate::records) use store::{find, remove, save};
pub(super) use store::{of_ticket, remove_all_of};

/// The most criteria a ticket has.
pub const MOST_CRITERIA: usize = 100;

/// Something that has to be true before a ticket is done.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Criterion {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub text: Line<500>,
    pub is_done: bool,
}
