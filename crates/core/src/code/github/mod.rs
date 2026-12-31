//! The pull requests of a codebase whose repository is on GitHub.
//!
//! The person's own `gh`, GitHub's command-line tool, asks for them, so their key stays with it: Strander never asks for the
//! key and never sees it. It is asked about the one repository that the person turned this on for, and nothing but
//! `github.com` is reached. All of it only reads, but [`send`], which sends a review that the person wrote,
//! [`answer`], which sends their answer to a comment, [`create`], which creates a pull request that they wrote, and
//! [`mark_viewed`], which marks a file that they are done with.
//!
//! What GitHub answers was written by anybody. It is read into the types here, and what does not fit is refused.

mod asking;
mod creating;
mod failure;
mod images;
mod program;
mod pull_requests;
mod repository;
mod review;
mod viewed;

use std::path::PathBuf;

pub use creating::{CommitToMerge, CreateError, NewPullRequest, PullRequestStart, create, start};
pub use failure::GitHubError;
pub use images::WrittenAddress;
pub use pull_requests::{
    Check, CheckState, CommitOfPullRequest, CommitOnGitHub, FileOfPullRequest, Hunk, Label,
    PullRequest, PullRequestFiles, PullRequestRead, PullRequestState, PullRequests, Remark,
    RemarkKind, Reply, ReviewDecision,
};
pub use repository::{GitHubPlace, allowed, place, place_of};
pub use review::{AnswerError, SendError, Verdict, answer, send};
pub use viewed::{ViewedFile, mark_viewed};

/// What reaches GitHub for the person.
#[derive(Debug, Clone, Default)]
pub struct GitHub {
    /// The program to use in the place of the person's `gh`.
    program: Option<PathBuf>,
}

impl GitHub {
    /// With `program` in the place of the `gh` of this Mac.
    pub fn with(program: PathBuf) -> Self {
        Self {
            program: Some(program),
        }
    }
}
