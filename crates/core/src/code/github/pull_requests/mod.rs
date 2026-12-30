//! The pull requests as GitHub has them. Nothing here writes one.

mod answer;
mod files;
mod listing;
mod reading;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub(super) use answer::line;
pub use files::{FileOfPullRequest, Hunk, PullRequestFiles};
pub use listing::{PullRequest, PullRequestState, PullRequests};
pub use reading::{Check, CommitOfPullRequest, PullRequestRead, Remark, RemarkKind, Reply};

/// What the reviews of a pull request come to, where the repository asks for some.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all(serialize = "camelCase", deserialize = "SCREAMING_SNAKE_CASE"))]
#[ts(export, rename_all = "camelCase")]
pub enum ReviewDecision {
    Approved,
    ChangesRequested,
    ReviewRequired,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum CheckState {
    Passed,
    Failed,
    Running,
    /// It had nothing to do.
    Skipped,
}
