//! A pull request that the person creates from the branch that is checked out: what it would say, and the making of it.

use std::fmt::Write;

use serde::{Deserialize, Serialize};
use serde_json::json;
use ts_rs::TS;

use super::pull::line;
use super::review::{reasons, refused};
use super::{GitHub, GitHubError, GitHubRepository, allowed, place};
use crate::code::{Code, Way};
use crate::git::{BranchName, GitState, Repository};
use crate::records::Codebase;
use crate::values::{Line, Text, turns_direction};

/// The longest title that GitHub takes.
const LONGEST_TITLE: usize = 256;
/// The longest text. GitHub takes 65,536 signs.
const LONGEST_TEXT: usize = 60_000;
/// How many commits GitHub gives at once, which are the most that a text names.
const MOST_COMMITS: usize = 100;

/// Where a repository can have a text that each pull request begins with.
const TEMPLATES: [&str; 6] = [
    ".github/pull_request_template.md",
    ".github/PULL_REQUEST_TEMPLATE.md",
    "pull_request_template.md",
    "PULL_REQUEST_TEMPLATE.md",
    "docs/pull_request_template.md",
    "docs/PULL_REQUEST_TEMPLATE.md",
];

/// What stands in the way of a pull request from the branch that is checked out, or what it would say.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(tag = "is", rename_all = "camelCase")]
#[ts(export)]
pub enum PullRequestStart {
    /// A commit is checked out and no branch.
    NoBranch,
    /// The branch goes to a remote that is not on GitHub.
    Elsewhere { branch: String },
    /// It has commits that GitHub has not.
    NotPushed { branch: String },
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
        commits: u32,
        /// Taken from the commits, for the person to change.
        title: String,
        text: String,
    },
}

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

/// Where a branch is on GitHub.
struct Head {
    repository: GitHubRepository,
    branch: String,
}

impl Head {
    /// Where the branch that is checked out goes to, or nothing when that is not on GitHub. One that was never pushed gets its
    /// own name at the remote that a push takes.
    async fn of(repository: &Repository, state: &GitState) -> Result<Option<Self>, GitHubError> {
        let remotes = repository.remotes().await?;
        let (remote, branch) = match (&state.upstream, &state.branch) {
            (Some(upstream), _) => {
                // The name of a remote can have a slash in it too.
                let mut names: Vec<_> = remotes.iter().map(|(name, _)| name.as_str()).collect();
                names.sort_by_key(|name| std::cmp::Reverse(name.len()));
                let found = names.into_iter().find_map(|name| {
                    let branch = upstream.strip_prefix(name)?.strip_prefix('/')?;
                    Some((name.to_owned(), branch.to_owned()))
                });
                match found {
                    Some(found) => found,
                    // It follows another one on this Mac.
                    None => return Ok(None),
                }
            }
            (None, Some(branch)) => (repository.remote().await?, branch.clone()),
            (None, None) => return Ok(None),
        };
        let own: Vec<_> = (remotes.into_iter())
            .filter(|(name, _)| *name == remote)
            .collect();
        let repository = place(&own).and_then(|place| place.repository);
        Ok(repository.map(|repository| Self { repository, branch }))
    }

    /// As GitHub names it, also from another repository.
    fn name(&self) -> String {
        format!("{}:{}", self.repository.owner(), self.branch)
    }

    fn is(&self, repository: &GitHubRepository, branch: &str) -> bool {
        // GitHub does not tell the capitals of a repository apart.
        let same = self.repository.to_string();
        same.eq_ignore_ascii_case(&repository.to_string()) && self.branch == branch
    }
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
    if state.upstream.is_none() || state.ahead > 0 || !github.has(&head).await? {
        return Ok(PullRequestStart::NotPushed { branch });
    }
    let new = github.new_commits(&to, &into, &head).await?;
    if new.count == 0 {
        return Ok(PullRequestStart::NothingNew { branch, into });
    }
    let (title, text) = said(&new, template(folder).await.as_deref());
    Ok(PullRequestStart::Ready {
        branch,
        into,
        commits: new.count,
        title,
        text,
    })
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

#[derive(Deserialize)]
struct Numbered {
    number: u32,
}

#[derive(Deserialize)]
struct Named {
    name: String,
}

/// The commits that a pull request would have, the oldest first.
#[derive(Deserialize)]
struct NewCommits {
    count: u32,
    messages: Vec<String>,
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

    /// Whether a branch is on GitHub.
    async fn has(&self, head: &Head) -> Result<bool, GitHubError> {
        let branch = escaped(&head.branch);
        let path = format!("repos/{}/git/ref/heads/{branch}", head.repository);
        match self.get(&path, "{name: .ref}").await {
            Ok(Named { .. }) => Ok(true),
            Err(GitHubError::NotShown) => Ok(false),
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
        // What a merge says is of no pull request.
        let filter = "{count: .total_commits, messages: [.commits[] | select(.parents | length < 2) | .commit.message]}";
        self.get(&path, filter).await
    }
}

/// What a pull request would say: as its commit does, or with a line for each one when there are several.
fn said(new: &NewCommits, template: Option<&str>) -> (String, String) {
    let parts: Vec<_> = (new.messages.iter())
        .map(|message| {
            let (first, rest) = message.trim().split_once('\n').unwrap_or((message, ""));
            (line(first.trim()), rest.trim())
        })
        .collect();
    let title = parts.first().map(|(first, _)| first.as_str());
    let mut text = match parts.as_slice() {
        [(_, rest)] => (*rest).to_owned(),
        all => {
            let mut list = String::new();
            for (first, _) in all {
                let _ = writeln!(list, "- {first}");
            }
            if new.count as usize > MOST_COMMITS {
                let _ = writeln!(list, "- And {} more", new.count as usize - MOST_COMMITS);
            }
            list
        }
    };
    if let Some(template) = template {
        text = format!("{}\n\n{template}", text.trim_end());
    }
    let text: String = (text.chars())
        .filter(|sign| matches!(sign, '\n' | '\t') || !sign.is_control())
        .filter(|sign| !turns_direction(*sign))
        .collect();
    (
        cut(title.unwrap_or_default(), LONGEST_TITLE),
        cut(text.trim(), LONGEST_TEXT),
    )
}

/// The start of a text, as long as a value can be.
fn cut(text: &str, most: usize) -> String {
    let mut length = 0;
    let fits = text.chars().take_while(|sign| {
        length += sign.len_utf16();
        length <= most
    });
    fits.collect()
}

/// The text that the repository wants each pull request to begin with, as the checked-out branch has it.
async fn template(folder: &std::path::Path) -> Option<String> {
    let code = Code::new(folder);
    for place in TEMPLATES {
        let way = Way::parse(place).ok()?;
        if let Ok(Some(file)) = code.read(way, None).await {
            return Some(file.text.trim().to_owned()).filter(|text| !text.is_empty());
        }
    }
    None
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

    fn commits(messages: &[&str]) -> NewCommits {
        NewCommits {
            count: messages.len().try_into().unwrap(),
            messages: messages.iter().map(|one| (*one).to_owned()).collect(),
        }
    }

    #[test]
    fn should_say_what_the_commits_say() {
        let one = commits(&["Ask once\n\nIt was \u{202e}slow.\n"]);
        let several = commits(&["Ask once\n\nWhy", "Test it"]);

        assert_eq!(said(&one, None), ("Ask once".into(), "It was slow.".into()));
        assert_eq!(
            said(&several, Some("## Checked")),
            (
                "Ask once".into(),
                "- Ask once\n- Test it\n\n## Checked".into()
            )
        );
        // All of them are merges.
        assert_eq!(said(&commits(&[]), None), (String::new(), String::new()));
    }

    #[test]
    fn should_say_no_more_than_github_takes() {
        let long = format!("{}\n\n{}", "ä".repeat(300), "x".repeat(70_000));

        let (title, text) = said(&commits(&[&long]), None);

        assert!(Line::<LONGEST_TITLE>::parse(&title).is_ok());
        assert!(Text::<LONGEST_TEXT>::parse(&text).is_ok());
    }

    #[test]
    fn should_let_no_name_of_a_branch_act_in_an_address() {
        assert_eq!(
            escaped("a/b?x=1&y#{owner}%2F ä"),
            "a/b%3Fx%3D1%26y%23%7Bowner%7D%252F%20%C3%A4"
        );
    }
}
