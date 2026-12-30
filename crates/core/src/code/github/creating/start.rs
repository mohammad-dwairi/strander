use std::fmt::Write;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::head::Head;
use super::proposal::{said, template};
use crate::code::git::{BranchName, Repository};
use crate::code::github::GitHub;
use crate::code::github::GitHubError;
use crate::code::github::failure::unknown;
use crate::code::github::pull_requests::{ChangedFile, FILES, PullRequestFiles, line};
use crate::code::github::repository::allowed;
use crate::foundation::values::{CommitId, GitHubRepository};
use crate::records::Codebase;

/// How many commits GitHub gives at once, which are the most that a text names.
pub(super) const MOST_COMMITS: usize = 100;

/// How many files GitHub names at most between two branches.
const MOST_FILES: usize = 300;

/// What stands in the way of a pull request from the branch that is checked out, or what it would say.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(tag = "is", rename_all = "camelCase", rename_all_fields = "camelCase")]
#[ts(export)]
pub enum PullRequestStart {
    /// A commit is checked out and no branch.
    NoBranch,
    /// The branch goes to a remote that is not on GitHub.
    Elsewhere { branch: String },
    /// It has commits that GitHub has not.
    NotPushed {
        branch: String,
        /// How many of them no remote has, as far as this Mac knows.
        commits: u32,
    },
    /// There is an open one already.
    Open { number: u32 },
    /// Its commits go to the very branch that they would be merged into.
    IntoItself { branch: String, into: String },
    /// GitHub has no commit of it that `into` has not.
    NothingNew { branch: String, into: String },
    Ready {
        branch: String,
        /// The branch that it would be merged into.
        into: String,
        /// How many commits it would have, of which GitHub names the first hundred.
        commit_count: u32,
        /// The oldest first.
        commits: Vec<CommitToMerge>,
        /// The last commit of the branch, as GitHub has it.
        #[ts(type = "string")]
        head: CommitId,
        changes: PullRequestFiles,
        /// Taken from the commits, for the person to change.
        title: String,
        text: String,
    },
}

/// A commit that a pull request would have.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommitToMerge {
    #[ts(type = "string")]
    pub id: CommitId,
    pub subject: String,
}

/// Looks at what a pull request of the branch that is checked out would be: into `into`, or into the main branch of the
/// repository. Nothing is written for it.
///
/// # Errors
///
/// Fails when the person did not turn this on, and when Git or GitHub cannot be asked.
pub async fn start(
    github: &GitHub,
    codebase: &Codebase,
    into: Option<&BranchName>,
) -> Result<PullRequestStart, GitHubError> {
    let to = allowed(codebase).await?;
    let folder = codebase.folder.as_path();
    let repository = Repository::at(folder).ok_or(GitHubError::NotAllowed)?;
    let state = repository.changes().await?;
    let Some(branch) = state.branch.clone() else {
        return Ok(PullRequestStart::NoBranch);
    };
    let Some(head) = Head::of(&repository, &state).await? else {
        return Ok(PullRequestStart::Elsewhere { branch });
    };
    let into = match into {
        Some(into) => into.as_str().to_owned(),
        None => github.main_branch(&to).await?,
    };
    if head.is(&to, &into) {
        return Ok(PullRequestStart::IntoItself { branch, into });
    }
    if let Some(number) = github.open_of(&to, &head).await? {
        return Ok(PullRequestStart::Open { number });
    }
    let is_pushed = state.upstream.is_some() && state.ahead == 0;
    let pushed = match is_pushed {
        true => github.last_commit(&head).await?,
        false => None,
    };
    let Some(last) = pushed else {
        let commits = repository.commits_only_here().await?;
        return Ok(PullRequestStart::NotPushed { branch, commits });
    };
    let new = github.new_commits(&to, &into, &head).await?;
    if new.count == 0 {
        return Ok(PullRequestStart::NothingNew { branch, into });
    }
    let (title, text) = said(&new, template(folder).await.as_deref());
    Ok(PullRequestStart::Ready {
        branch,
        into,
        commit_count: new.count,
        commits: new.list(),
        head: last,
        changes: new.changes()?,
        title,
        text,
    })
}

#[derive(Deserialize)]
pub(super) struct Numbered {
    pub(super) number: u32,
}

#[derive(Deserialize)]
struct Named {
    name: String,
}

/// The commits that a pull request would have, the oldest first.
#[derive(Deserialize)]
pub(super) struct NewCommits {
    pub(super) count: u32,
    pub(super) commits: Vec<NewCommit>,
    /// Where the two branches parted.
    pub(super) base: String,
    pub(super) files: Vec<ChangedFile>,
}

#[derive(Deserialize)]
pub(super) struct NewCommit {
    pub(super) sha: String,
    pub(super) message: String,
    /// What a merge says is of no pull request.
    pub(super) is_merge: bool,
}

impl NewCommits {
    fn list(&self) -> Vec<CommitToMerge> {
        (self.commits.iter())
            .filter_map(|NewCommit { sha, message, .. }| {
                Some(CommitToMerge {
                    id: CommitId::parse(sha)?,
                    subject: line(message.trim().lines().next().unwrap_or_default()),
                })
            })
            .collect()
    }

    fn changes(self) -> Result<PullRequestFiles, GitHubError> {
        Ok(PullRequestFiles {
            base: CommitId::parse(&self.base).ok_or_else(unknown)?,
            is_cut: self.files.len() >= MOST_FILES,
            files: (self.files.into_iter())
                .filter_map(ChangedFile::read)
                .collect(),
        })
    }
}

#[derive(Deserialize)]
struct LastCommit {
    sha: String,
}

impl GitHub {
    /// The branch that a repository merges into, unless a person says another one.
    async fn main_branch(&self, repository: &GitHubRepository) -> Result<String, GitHubError> {
        let path = format!("repos/{repository}");
        let Named { name } = self.get(&path, "{name: .default_branch}").await?;
        Ok(name)
    }

    /// The open pull request of a branch, if it has one.
    async fn open_of(
        &self,
        to: &GitHubRepository,
        head: &Head,
    ) -> Result<Option<u32>, GitHubError> {
        let head = escaped(&head.name());
        let path = format!("repos/{to}/pulls?state=open&per_page=1&head={head}");
        let all: Vec<Numbered> = self.get(&path, "[.[] | {number}]").await?;
        Ok(all.first().map(|one| one.number))
    }

    /// The last commit of a branch on GitHub, or nothing when it is not there.
    async fn last_commit(&self, head: &Head) -> Result<Option<CommitId>, GitHubError> {
        let branch = escaped(&head.branch);
        let path = format!("repos/{}/git/ref/heads/{branch}", head.repository);
        match self.get(&path, "{sha: .object.sha}").await {
            Ok(LastCommit { sha }) => CommitId::parse(&sha).map(Some).ok_or_else(unknown),
            Err(GitHubError::NotShown) => Ok(None),
            Err(error) => Err(error),
        }
    }

    async fn new_commits(
        &self,
        to: &GitHubRepository,
        into: &str,
        head: &Head,
    ) -> Result<NewCommits, GitHubError> {
        let Head { repository, branch } = head;
        // Its own branch needs no more than its name. Another one of the same owner is told apart by its own.
        let head = match head.is(to, branch) {
            true => branch.clone(),
            false => format!("{}:{}:{branch}", repository.owner(), repository.name()),
        };
        let (into, head) = (escaped(into), escaped(&head));
        let path = format!("repos/{to}/compare/{into}...{head}?per_page={MOST_COMMITS}");
        let filter = format!(
            "{{count: .total_commits, base: .merge_base_commit.sha, \
            commits: [.commits[] | {{sha, message: .commit.message, is_merge: (.parents | length > 1)}}], \
            files: ((.files // []) | {FILES})}}"
        );
        self.get(&path, &filter).await
    }
}

/// A name as a part of an address, in which no sign of it means anything else.
fn escaped(name: &str) -> String {
    let mut escaped = String::new();
    for byte in name.bytes() {
        match byte {
            b'a'..=b'z' | b'A'..=b'Z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' | b'/' | b':' => {
                escaped.push(byte.into());
            }
            _ => {
                let _ = write!(escaped, "%{byte:02X}");
            }
        }
    }
    escaped
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_let_no_name_of_a_branch_act_in_an_address() {
        assert_eq!(
            escaped("a/b?x=1&y#{owner}%2F ä"),
            "a/b%3Fx%3D1%26y%23%7Bowner%7D%252F%20%C3%A4"
        );
    }
}
