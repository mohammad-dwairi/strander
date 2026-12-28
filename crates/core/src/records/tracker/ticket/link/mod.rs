//! What a ticket is linked to: items of its project, and pull requests of its codebases.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::TicketSummary;
use crate::foundation::values::{GitHubRepository, Id};
use crate::records::tracker::board::{Column, TrackerKey};
pub(super) use store::remove_all_of;
pub(in crate::records) use store::{
    insert, insert_pull_request, remove, remove_all_to, remove_all_to_codebase, remove_pull_request,
};

/// A pull request that a ticket is linked to. What it comes to is on GitHub alone.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkedPullRequest {
    /// Of the link.
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub codebase_id: Id,
    /// The one that the codebase led to when it was linked.
    #[ts(type = "string")]
    pub repository: GitHubRepository,
    pub number: u32,
}

/// A ticket that is linked to a plan, a document or a canvas, as the page of that one shows it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkedTicket {
    #[ts(type = "string")]
    pub tracker_id: Id,
    #[ts(type = "string")]
    pub tracker_key: TrackerKey,
    /// The one that it is in.
    pub column: Column,
    pub ticket: TicketSummary,
}
