//! One of them, with all that was said about it.

mod answer;

use serde::Serialize;
use serde_json::json;
use time::OffsetDateTime;
use ts_rs::TS;

use super::listing::PullRequestState;
use super::{CheckState, Label, ReviewDecision};
use crate::code::github::GitHub;
use crate::code::github::GitHubError;
use crate::code::github::asking::OfRepository;
use crate::foundation::values::{CommitId, GitHubRepository, Way};
use crate::records::DiffSide;
use answer::OnePullRequest;

const READ: &str = include_str!("read.graphql");

impl GitHub {
    /// A pull request with its checks, its commits and what was said about it.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_requests`] does, and when there is no such pull request.
    pub async fn pull_request(
        &self,
        repository: &GitHubRepository,
        number: u32,
    ) -> Result<PullRequestRead, GitHubError> {
        let variables = json!({
            "owner": repository.owner(),
            "name": repository.name(),
            "number": number,
        });
        let found: OfRepository<OnePullRequest> = self.query(READ, variables).await?;
        let found = found.repository.ok_or(GitHubError::NotShown)?.pull_request;
        Ok(found.ok_or(GitHubError::NoPullRequest)?.read())
    }
}

/// A pull request with all that is said of it. Its files are read by themselves.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequestRead {
    pub number: u32,
    pub title: String,
    pub author: String,
    /// Whether the person made it.
    pub is_own: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    pub state: PullRequestState,
    pub is_draft: bool,
    /// What it says of itself, in Markdown.
    pub text: String,
    /// The branch that it comes from, with its owner when that is in another repository.
    pub from: String,
    /// The branch that it goes into.
    pub into: String,
    pub labels: Vec<Label>,
    /// Who approved it, and did not take that back since.
    pub approved_by: Vec<String>,
    /// The last commit of the branch that it goes into, and its own.
    #[ts(type = "string")]
    pub base: CommitId,
    #[ts(type = "string")]
    pub head: CommitId,
    /// Nothing while GitHub does not know it yet.
    pub has_conflicts: Option<bool>,
    pub decision: Option<ReviewDecision>,
    pub additions: u32,
    pub deletions: u32,
    pub file_count: u32,
    pub checks: Vec<Check>,
    /// The last ones, the oldest of these first.
    pub commits: Vec<CommitOfPullRequest>,
    /// What was said last, the oldest of it first.
    pub remarks: Vec<Remark>,
    /// Whether it has more checks, commits or remarks than are here.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Check {
    pub name: String,
    pub state: CheckState,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommitOfPullRequest {
    #[ts(type = "string")]
    pub id: CommitId,
    pub subject: String,
    pub author: String,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub authored_at: OffsetDateTime,
}

/// Something that was said about a pull request, and what others answered to it.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Remark {
    pub kind: RemarkKind,
    pub author: String,
    /// Whether the person wrote it.
    pub is_own: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
    /// In Markdown. A review can say nothing but its decision.
    pub text: String,
    /// The file that it is about.
    #[ts(type = "string | null")]
    pub path: Option<Way>,
    /// The first of the lines there, which is the only one of most. Nothing when it is about the whole file.
    pub from: Option<u32>,
    /// The last one, below which it stands.
    pub line: Option<u32>,
    /// What stood on the last of these lines when it was written.
    pub code: Vec<String>,
    /// Which state of the file that line is in.
    pub side: DiffSide,
    /// Whether somebody marked it as done.
    pub is_resolved: bool,
    /// Whether the line was changed since.
    pub is_outdated: bool,
    pub replies: Vec<Reply>,
    /// What an answer to it names. Nothing for what is about no file, which GitHub has no answers for.
    #[ts(type = "number | null")]
    pub answers_to: Option<u64>,
    /// Whether it has more answers than are here.
    pub is_cut: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum RemarkKind {
    Comment,
    /// About a file.
    OnFile,
    /// A review without a decision.
    Reviewed,
    Approved,
    ChangesRequested,
    /// A review that no longer counts.
    Dismissed,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Reply {
    pub author: String,
    pub is_own: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
    pub text: String,
}
