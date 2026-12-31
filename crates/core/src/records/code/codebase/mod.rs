//! The codebases of each project: which folders of this Mac are linked to it, and what Strander may read of each.

mod operations;
mod store;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{GitHubRepository, Id};
use crate::records::code::folder_on_mac::FolderOnMac;
pub(in crate::records) use store::{check, find, has_folder, ids_of, remove};

/// The most codebases a project has.
pub const MOST_CODEBASES: usize = 50;

/// A folder with code on this Mac that a person linked to a project. What is in it is not Strander's: `code` reads and writes
/// the files, and nothing of them is kept here.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Codebase {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub folder: FolderOnMac,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    /// Whether the person lets Strander read the worktrees of its repository, which can be outside of the folder.
    pub reads_worktrees: bool,
    /// The repository whose pull requests the person lets Strander read on GitHub, or nothing while they did not.
    #[ts(type = "string | null")]
    pub pull_requests_of: Option<GitHubRepository>,
}
