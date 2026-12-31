//! Git in a codebase: what was changed since the last commit, commits, branches, and what goes to and comes from a remote.
//!
//! Everything is done by the person's own Git, with their settings and their keys, so it does here what it does in a
//! terminal. It runs in the folder of a codebase alone, and only when Git's own folder is right in it: a repository around
//! the codebase is another one, which the person did not link. Whoever asks names files by their way and a branch by its
//! name, and never an option of Git.
//!
//! What is read again and again, without the person asking for it, starts no other program: see [`program`]. What the person asks
//! for, such as a commit, runs the hooks of the repository as it does everywhere.

mod blame;
mod branches;
mod commits;
mod failure;
mod program;
mod remotes;
mod state;
mod texts;
mod worktrees;

use std::path::{Path, PathBuf};

pub use blame::{Blame, BlamedCommit, BlamedLines};
pub use branches::{Branch, BranchName};
pub use commits::{Commit, CommitLabel, CommitRead, Commits, LabelKind, Message};
pub use failure::GitError;
use program::Git;
pub use remotes::PullKind;
pub use state::{ChangeKind, GitChange, GitState};
pub use texts::FileStates;
pub use worktrees::{Worktree, WorktreeId};

/// The repository in the folder of a codebase.
#[derive(Debug, Clone)]
pub struct Repository(PathBuf);

impl Repository {
    /// The repository in `folder`, or nothing when Git's own folder is not right in it.
    pub fn at(folder: &Path) -> Option<Self> {
        // In a further working tree it is a file that says where it is.
        (folder.join(".git").symlink_metadata().is_ok()).then(|| Self(folder.to_owned()))
    }

    /// Whether its settings lead Git to the files of another folder. Nothing can be done with such a repository, and each
    /// call about it fails with [`GitError::OtherFolder`].
    pub async fn leads_elsewhere(&self) -> bool {
        matches!(Git::reading(&self.0).await, Err(GitError::OtherFolder))
    }
}
