//! A pull request that the person creates from the branch that is checked out: what it would say, and the making of it.

mod head;
mod proposal;
mod start;

use serde::Deserialize;
use serde_json::json;
use ts_rs::TS;

use super::GitHub;
use super::failure::GitHubError;
use super::repository::allowed;
use super::review::{reasons, refused};
use crate::code::git::{BranchName, Repository};
use crate::foundation::values::{Line, Text};
use crate::records::Codebase;
use head::Head;
use start::Numbered;
pub use start::{CommitToMerge, PullRequestStart, start};

/// The longest title that GitHub takes.
const LONGEST_TITLE: usize = 256;

/// The longest text. GitHub takes 65,536 signs.
const LONGEST_TEXT: usize = 60_000;

/// A pull request to create, as the person wrote it.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewPullRequest {
    /// The one that was checked out when they looked at it.
    #[ts(type = "string")]
    pub branch: BranchName,
    #[ts(type = "string")]
    pub into: BranchName,
    #[ts(type = "string")]
    pub title: Line<LONGEST_TITLE>,
    #[ts(type = "string")]
    pub text: Text<LONGEST_TEXT>,
    pub is_draft: bool,
}

/// Why no pull request was created.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum CreateError {
    #[error("Another branch is checked out by now.")]
    OtherBranch,
    #[error("The branch is not on GitHub.")]
    NotPushed,
    #[error("There is an open pull request of the branch already.")]
    Taken,
    #[error("The branch has nothing that the other one has not.")]
    NothingNew,
    #[error("GitHub has no such branch to merge into.")]
    NoSuchBase,
    #[error("The repository takes no drafts.")]
    NoDrafts,
    /// The answer did not arrive, so the pull request can be there.
    #[error("Nobody knows whether GitHub got it.")]
    Unsure,
    #[error(transparent)]
    GitHub(#[from] GitHubError),
}

/// Creates a pull request of the branch that is checked out, because the person asked for it, and gives its number.
///
/// # Errors
///
/// Fails when another branch is checked out than they saw, and when GitHub refuses it.
pub async fn create(
    github: &GitHub,
    codebase: &Codebase,
    new: &NewPullRequest,
) -> Result<u32, CreateError> {
    let to = allowed(codebase).await?;
    let folder = codebase.folder.as_path();
    let repository = Repository::at(folder).ok_or(GitHubError::NotAllowed)?;
    let state = repository.changes().await.map_err(GitHubError::from)?;
    if state.branch.as_deref() != Some(new.branch.as_str()) {
        return Err(CreateError::OtherBranch);
    }
    let head = Head::of(&repository, &state).await?;
    let head = head.ok_or(CreateError::NotPushed)?;
    let mut asked = json!({
        "title": new.title,
        "body": new.text,
        "head": head.name(),
        "base": new.into,
        "draft": new.is_draft,
    });
    if head.repository.owner() == to.owner() && head.repository.name() != to.name() {
        // The name of the owner alone would not tell them apart.
        asked["head_repo"] = head.repository.name().into();
    }
    let done = github.post(&format!("repos/{to}/pulls"), &asked).await;
    let done = done.map_err(|error| match error {
        // It was stopped on its way.
        GitHubError::TooSlow => CreateError::Unsure,
        error => CreateError::GitHub(error),
    })?;
    if done.is_well {
        let made: Result<Numbered, _> = serde_json::from_slice(&done.output);
        return made
            .map(|made| made.number)
            .map_err(|_| CreateError::Unsure);
    }
    let reasons = reasons(&done.output);
    let has = |words: &str| reasons.contains(words);
    if has("pull request already exists") {
        return Err(CreateError::Taken);
    }
    if has("No commits between") {
        return Err(CreateError::NothingNew);
    }
    if String::from_utf8_lossy(&done.output).contains("Draft pull requests are not supported") {
        return Err(CreateError::NoDrafts);
    }
    if has("base invalid") {
        return Err(CreateError::NoSuchBase);
    }
    if has("head invalid") {
        return Err(CreateError::NotPushed);
    }
    Err(refused(done, &reasons).map_or(CreateError::Unsure, CreateError::GitHub))
}
