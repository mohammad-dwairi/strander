//! The branches: which there are, a new one, and to check one out.

mod branch;

use super::Repository;
use super::failure::GitError;
use super::program::Git;
use crate::foundation::values::CommitId;
pub use branch::{Branch, BranchName};

impl Repository {
    /// The branches here and those of the remotes, the ones with the newest commit first.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn branches(&self) -> Result<Vec<Branch>, GitError> {
        let done = Git::reading(&self.0)
            .await?
            .run(&[
                "for-each-ref",
                "--sort=-committerdate",
                "--count=1000",
                "--format=%(refname)%00%(symref)%00%(objectname)",
                "refs/heads",
                "refs/remotes",
            ])
            .await?;
        Ok(Branch::parse_all(&done.well()?.output))
    }

    /// Checks out a branch. One of a remote gets one of the same name here, which follows it.
    ///
    /// # Errors
    ///
    /// Fails when there is no such branch, and when something that is not committed would be lost.
    pub async fn switch(&self, name: &BranchName) -> Result<(), GitError> {
        self.state_to_change().await?;
        let branches = self.branches().await?;
        let branch = branches.iter().find(|branch| branch.name == *name);
        let args = match branch.ok_or(GitError::NoBranch)?.is_remote {
            true => vec!["switch", "--track", name.as_str()],
            false => vec!["switch", "--no-guess", name.as_str()],
        };
        Git::acting(&self.0).await?.run(&args).await?.well()?;
        Ok(())
    }

    /// Starts a branch at a commit, or at what is checked out when there is none, and checks it out.
    ///
    /// # Errors
    ///
    /// Fails when there is one of that name, and when Git takes no such name.
    pub async fn create_branch(
        &self,
        name: &BranchName,
        at: Option<&CommitId>,
    ) -> Result<(), GitError> {
        self.state_to_change().await?;
        let git = Git::acting(&self.0).await?;
        let check = ["check-ref-format", "--branch", name.as_str()];
        if !git.run(&check).await?.is_well {
            return Err(GitError::NoBranchName);
        }
        let mut args = vec!["switch", "--no-track", "--create", name.as_str()];
        args.extend(at.map(CommitId::as_str));
        git.run(&args).await?.well()?;
        Ok(())
    }
}
