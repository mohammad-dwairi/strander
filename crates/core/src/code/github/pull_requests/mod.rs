//! The pull requests as GitHub has them. Nothing here writes one.

mod answer;
mod commit;
mod files;
mod listing;
mod reading;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

pub(super) use answer::line;
pub use commit::CommitOnGitHub;
pub(super) use files::{ChangedFile, FILES};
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

/// A label that a repository gives to its pull requests.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export, rename = "LabelOfPullRequest")]
pub struct Label {
    pub name: String,
    /// Six digits of the base 16, such as `1d76db`.
    pub color: Option<String>,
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
