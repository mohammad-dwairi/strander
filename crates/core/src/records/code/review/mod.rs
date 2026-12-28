//! What the person wants to say of each pull request, until it is sent.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{CommitId, GitHubRepository, Id, Text, Way};
use crate::records::database::changes::AppName;
use crate::records::people::CommentText;
pub(in crate::records) use store::{
    delete_all_of, delete_comment, find_comment, remove_all_of, say,
};

/// The most comments a review has before it is sent.
pub const MOST_REVIEW_COMMENTS: usize = 200;

/// The pull request that a review is about: which one of the repository that a codebase leads to.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ReviewAt {
    pub workspace: Id,
    pub project: Id,
    pub codebase: Id,
    pub repository: GitHubRepository,
    pub number: u32,
}

/// What a person wants to say of a pull request and did not send yet. It is on this Mac alone.
#[derive(Debug, Clone, Default, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Review {
    /// That of the summary: 0 while nothing was written.
    pub revision: u32,
    #[ts(type = "string")]
    pub summary: Text<20_000>,
    /// The oldest first.
    pub comments: Vec<ReviewComment>,
}

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReviewComment {
    #[ts(type = "string")]
    pub id: Id,
    pub revision: u32,
    #[serde(flatten)]
    #[ts(flatten)]
    pub spot: ReviewSpot,
    /// The app that wrote it, or nothing for the person.
    #[ts(type = "string | null")]
    pub author_app: Option<AppName>,
    /// In Markdown.
    #[ts(type = "string")]
    pub text: CommentText,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// The lines that a comment is about, in a file as it is in one commit.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(
    rename_all = "camelCase",
    deny_unknown_fields,
    try_from = "SpotAsWritten"
)]
#[ts(export)]
pub struct ReviewSpot {
    /// The last commit of the pull request when it was written.
    #[ts(type = "string")]
    pub commit: CommitId,
    #[ts(type = "string")]
    pub path: Way,
    pub side: DiffSide,
    /// The first of the lines, counted from 1, and the last one.
    pub from: u32,
    pub to: u32,
}

/// Which state of a file a line is in: the one before the pull request, or the one after it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum DiffSide {
    Before,
    After,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct SpotAsWritten {
    commit: CommitId,
    path: Way,
    side: DiffSide,
    from: u32,
    to: u32,
}

impl TryFrom<SpotAsWritten> for ReviewSpot {
    type Error = &'static str;

    fn try_from(spot: SpotAsWritten) -> Result<Self, Self::Error> {
        if spot.from == 0 || spot.from > spot.to {
            return Err("the lines are in no order");
        }
        Ok(Self {
            commit: spot.commit,
            path: spot.path,
            side: spot.side,
            from: spot.from,
            to: spot.to,
        })
    }
}
