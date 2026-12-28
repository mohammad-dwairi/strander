//! The worktrees of a repository, which can be anywhere on the Mac, and what was changed in one.

mod worktree;

use std::path::{Path, PathBuf};

use tokio::task;

use super::Repository;
use super::commits::{Commit, log_of};
use super::failure::GitError;
use super::program::Git;
pub use worktree::{Worktree, WorktreeId};

impl Repository {
    /// The worktrees of the repository, the main one first, with the last commit of each. It is read in the folder of this
    /// one, and nothing is read in the others.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn worktrees(&self) -> Result<Vec<Worktree>, GitError> {
        let git = Git::reading(&self.0).await?;
        let mut worktrees = self.named_worktrees(&git).await?;
        let mut args = vec!["--no-walk", "--ignore-missing"];
        args.extend((worktrees.iter()).filter_map(|one| Some(one.head.as_ref()?.as_str())));
        if args.len() == 2 {
            return Ok(worktrees);
        }
        let commits = Commit::parse_all(&log_of(&git, &args).await?.output);
        for worktree in &mut worktrees {
            let last = (commits.iter()).find(|commit| Some(&commit.id) == worktree.head.as_ref());
            worktree.commit = last.cloned();
        }
        Ok(worktrees)
    }

    /// Whether `folder` is in one of the worktrees that this repository names. Nothing is read there, so a repository can name one
    /// that is not its own: this is for what loses nothing by it.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn names_worktree_of(&self, folder: &Path) -> Result<bool, GitError> {
        let git = Git::reading(&self.0).await?;
        let worktrees = self.named_worktrees(&git).await?;
        Ok((worktrees.iter()).any(|worktree| folder.starts_with(&worktree.folder)))
    }

    /// The folder of the worktree `id`, once it is sure that it belongs to this repository: that it is named here does not
    /// say so. Whether the person lets Strander read it is for the caller to know.
    ///
    /// # Errors
    ///
    /// Fails when there is no such worktree, or its folder is not there.
    pub async fn worktree(&self, id: &WorktreeId) -> Result<PathBuf, GitError> {
        let git = Git::reading(&self.0).await?;
        let worktrees = self.named_worktrees(&git).await?;
        let named = worktrees.iter().find(|worktree| worktree.id == *id);
        let named = PathBuf::from(&named.ok_or(GitError::NoWorktree)?.folder);
        let common = ["rev-parse", "--path-format=absolute", "--git-common-dir"];
        let common = git.run(&common).await?.well()?.output;
        let common = String::from_utf8_lossy(&common)
            .trim_end_matches('\n')
            .to_owned();
        task::spawn_blocking(move || worktree::belonging(&named, Path::new(&common)))
            .await
            .map_err(|error| GitError::System(error.to_string()))?
            .ok_or(GitError::NoWorktree)
    }

    async fn named_worktrees(&self, git: &Git) -> Result<Vec<Worktree>, GitError> {
        let list = ["worktree", "list", "--porcelain", "-z"];
        let done = git.run(&list).await?;
        if !done.is_well && !done.is_cut {
            return Err(done.into());
        }
        Ok(Worktree::parse_all(&done.output, &self.0))
    }
}
