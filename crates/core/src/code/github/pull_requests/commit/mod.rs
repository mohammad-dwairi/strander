//! What one commit of a pull request changes, and what it says.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::files::{ChangedFile, FILES, FILES_AT_ONCE, MOST_FILES, PullRequestFiles};
use crate::code::github::GitHub;
use crate::code::github::failure::GitHubError;
use crate::foundation::values::{CommitId, GitHubRepository};

/// A commit as GitHub's REST gives it, with some of its files on each page.
#[derive(Deserialize)]
struct Page {
    message: String,
    parents: Vec<CommitId>,
    files: Vec<ChangedFile>,
}

/// What a commit says and changes.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommitOnGitHub {
    /// The whole of it, as it was written.
    pub message: String,
    /// Whether it brings branches together. It is compared with the first commit before it.
    pub is_merge: bool,
    pub changes: PullRequestFiles,
}

impl GitHub {
    /// What a commit says, and the files that it changes since the one before it.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_requests`] does, and when the repository has no such commit.
    pub async fn commit(
        &self,
        repository: &GitHubRepository,
        commit: &CommitId,
    ) -> Result<CommitOnGitHub, GitHubError> {
        let filter = format!(
            "{{message: .commit.message, parents: [.parents[].sha], files: ((.files // []) | {FILES})}}"
        );
        let mut files = Vec::new();
        let mut page = 1;
        loop {
            let path = format!(
                "repos/{repository}/commits/{}?per_page={FILES_AT_ONCE}&page={page}",
                commit.as_str()
            );
            let read: Page = self.get(&path, &filter).await?;
            let is_last = read.files.len() < FILES_AT_ONCE;
            files.extend(read.files.into_iter().filter_map(ChangedFile::read));
            let is_cut = !is_last && files.len() >= MOST_FILES;
            if is_last || is_cut {
                let is_merge = read.parents.len() > 1;
                let before = read.parents.into_iter().next();
                return Ok(CommitOnGitHub {
                    message: read.message,
                    is_merge,
                    changes: PullRequestFiles {
                        base: before.unwrap_or_else(CommitId::nothing),
                        files,
                        is_cut,
                    },
                });
            }
            page += 1;
        }
    }
}
