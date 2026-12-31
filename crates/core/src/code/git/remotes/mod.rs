//! What goes to a remote and comes from it.

use serde::Deserialize;
use ts_rs::TS;

use super::Repository;
use super::failure::{GitError, said_in};
use super::program::Git;
use crate::foundation::values::Way;

/// How a pull puts together what both sides have.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum PullKind {
    /// As the person's settings say.
    Usual,
    Merge,
    Rebase,
}

impl Repository {
    /// Asks the remote what is new there, and changes no file.
    ///
    /// # Errors
    ///
    /// Fails when the remote cannot be reached.
    pub async fn fetch(&self) -> Result<(), GitError> {
        self.remote().await?;
        let git = Git::acting(&self.0).await?.over_the_network();
        git.run(&["fetch"]).await?.well()?;
        Ok(())
    }

    /// Takes over what the remote has. When both changed the same lines, everything is put back as it was.
    ///
    /// # Errors
    ///
    /// Fails when the remote cannot be reached, when something that is not committed would be lost, and when both sides
    /// have commits and nothing says how to put them together.
    pub async fn pull(&self, kind: PullKind) -> Result<(), GitError> {
        let state = self.state_to_change().await?;
        self.remote().await?;
        if state.upstream.is_none() {
            return Err(GitError::NoUpstream);
        }
        let git = Git::acting(&self.0).await?.over_the_network();
        let args: &[&str] = match kind {
            PullKind::Usual => &["pull", "--no-edit"],
            PullKind::Merge => &["pull", "--no-edit", "--no-rebase", "--ff"],
            PullKind::Rebase => &["pull", "--rebase"],
        };
        let done = git.run(args).await?;
        if done.is_well {
            return Ok(());
        }
        // It was not half done before, so this is what the pull began.
        if self.is_half_done(&git).await? {
            let list = ["diff", "--name-only", "--diff-filter=U", "-z"];
            let list = git.run(&list).await?.output;
            let files = (list.split(|byte| *byte == 0))
                .filter(|path| !path.is_empty())
                .filter_map(|path| Way::parse(str::from_utf8(path).ok()?).ok())
                .collect();
            for abort in [["merge", "--abort"], ["rebase", "--abort"]] {
                git.run(&abort).await?;
            }
            let said = said_in(&done);
            return Err(GitError::Conflict { files, said });
        }
        Err(done.into())
    }

    /// Sends the commits of the branch to its remote. A branch that follows none yet follows the one of the same name then.
    ///
    /// # Errors
    ///
    /// Fails when the remote cannot be reached, and when it has commits that are not here.
    pub async fn push(&self) -> Result<(), GitError> {
        let state = self.changes().await?;
        let git = Git::acting(&self.0).await?.over_the_network();
        let remote = self.remote().await?;
        let done = if state.upstream.is_some() {
            git.run(&["push"]).await?
        } else {
            git.run(&["push", "--set-upstream", &remote, "HEAD"])
                .await?
        };
        done.well()?;
        Ok(())
    }

    /// How many commits of what is checked out no branch of a remote has, as far as is known here.
    pub(in crate::code) async fn commits_only_here(&self) -> Result<u32, GitError> {
        let git = Git::reading(&self.0).await?;
        let args = ["rev-list", "--count", "HEAD", "--not", "--remotes"];
        let done = git.run(&args).await?.well()?;
        let count = String::from_utf8_lossy(&done.output);
        Ok(count.trim().parse().unwrap_or(0))
    }

    /// The remote that a new branch goes to.
    pub(in crate::code) async fn remote(&self) -> Result<String, GitError> {
        let done = Git::reading(&self.0).await?.run(&["remote"]).await?;
        let output = String::from_utf8_lossy(&done.well()?.output).into_owned();
        let mut names = output.lines().filter(|name| !name.starts_with('-'));
        let first = names.next().ok_or(GitError::NoRemote)?.to_owned();
        Ok(if names.any(|name| name == "origin") {
            "origin".into()
        } else {
            first
        })
    }

    /// The remotes, each with its name and the address that is fetched from. It can have a key in it.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn remotes(&self) -> Result<Vec<(String, String)>, GitError> {
        let git = Git::reading(&self.0).await?;
        let done = git.run(&["remote", "--verbose"]).await?.well()?;
        let output = String::from_utf8_lossy(&done.output).into_owned();
        let remotes = output.lines().filter_map(|line| {
            let (name, rest) = line.split_once('\t')?;
            // In a clone without all of its files, more stands behind it.
            let (address, _) = rest.rsplit_once(" (fetch)")?;
            Some((name.to_owned(), address.to_owned()))
        });
        Ok(remotes.collect())
    }
}
