use serde::Serialize;
use ts_rs::TS;

use super::commit;
use super::commit::Commit;
use crate::code::git::GitError;
use crate::code::git::Repository;
use crate::code::git::branches::BranchName;
use crate::code::git::program::{Git, LONGEST_LIST};
use crate::code::git::state::GitChange;
use crate::foundation::programs::Done;
use crate::foundation::values::{CommitId, Line};

/// How many commits are given at once.
const PART: usize = 200;

impl Repository {
    /// The commits of a branch, or of every branch and tag, the newest first, without the first `skip` of them. With `find`
    /// it gives those that have it in their message, and the one that it is the start of the hash of. With `author` it gives those
    /// alone whose author has it in their name or address.
    ///
    /// # Errors
    ///
    /// Fails when there is no such branch.
    pub async fn commits(
        &self,
        branch: Option<&BranchName>,
        find: Option<&Line<250>>,
        author: Option<&Line<250>>,
        skip: u32,
    ) -> Result<Commits, GitError> {
        let from = match branch {
            Some(name) => {
                let branches = self.branches().await?;
                let branch = branches.iter().find(|branch| branch.name == *name);
                let place = match branch.ok_or(GitError::NoBranch)?.is_remote {
                    true => "remotes",
                    false => "heads",
                };
                vec![format!("refs/{place}/{}", name.as_str())]
            }
            // Before the first commit there is no HEAD.
            None => [
                "--ignore-missing",
                "HEAD",
                "--branches",
                "--remotes",
                "--tags",
            ]
            .map(str::to_owned)
            .to_vec(),
        };
        let git = Git::reading(&self.0).await?;
        let find = find.map(Line::as_str);
        let author = author.map(|author| format!("--author={}", author.as_str()));
        let named = match find.filter(|find| commit::is_hash(find)) {
            Some(start) => commit_named(&git, start, author.as_deref()).await?,
            None => None,
        };
        let count = format!("--max-count={}", PART + 1);
        let skipped = format!("--skip={skip}");
        let grep = find.map(|find| format!("--grep={find}"));
        let mut options = vec![&*count, &*skipped];
        options.extend(grep.as_deref());
        options.extend(author.as_deref());
        options.extend(from.iter().map(String::as_str));
        let done = log_of(&git, &options).await?;
        let mut commits = Commit::parse_all(&done.output);
        let has_more = done.is_cut || commits.len() > PART;
        commits.truncate(PART);
        let read = u32::try_from(commits.len()).unwrap_or(0);
        if let Some(named) = named {
            commits.retain(|commit| commit.id != named.id);
            if skip == 0 {
                commits.insert(0, named);
            }
        }
        Ok(Commits {
            commits,
            next: (has_more && read > 0).then(|| skip.saturating_add(read)),
        })
    }

    /// What a commit says, and which files it changed.
    ///
    /// # Errors
    ///
    /// Fails when there is no such commit.
    pub async fn commit_read(&self, id: &CommitId) -> Result<CommitRead, GitError> {
        let git = Git::reading(&self.0).await?;
        let commit = (commit_named(&git, id.as_str(), None).await?).ok_or(GitError::NoCommit)?;
        let message = git
            .run(&[
                "log",
                "--max-count=1",
                "--no-show-signature",
                "--encoding=UTF-8",
                "--format=%B",
                id.as_str(),
                "--",
            ])
            .await?;
        let mut args = vec![
            "diff-tree",
            "-r",
            "-z",
            "--no-commit-id",
            "--name-status",
            "--no-renames",
            "--no-ext-diff",
            "--root",
        ];
        args.extend(commit.parents.first().map(CommitId::as_str));
        args.extend([id.as_str(), "--"]);
        let done = git.clone().limit(LONGEST_LIST).run(&args).await?;
        if !done.is_well && !done.is_cut {
            return Err(done.into());
        }
        let (changes, is_cut) = commit::changes(&done.output, done.is_cut);
        Ok(CommitRead {
            commit,
            message: commit::message(&message.output),
            changes,
            is_cut,
        })
    }
}

/// Says of commits what a list shows of them.
pub(in crate::code::git) async fn log_of(git: &Git, options: &[&str]) -> Result<Done, GitError> {
    let format = format!("--format={}", commit::FIELDS);
    let mut args = vec![
        "log",
        "-z",
        "--decorate=full",
        "--encoding=UTF-8",
        // Else the settings could have it start a program for each commit.
        "--no-show-signature",
        // An author is looked for under the name that is shown.
        "--no-mailmap",
        // What is looked for is text and no pattern.
        "--fixed-strings",
        "--regexp-ignore-case",
        &format,
    ];
    args.extend(options);
    args.push("--");
    let done = git.clone().limit(LONGEST_LIST).run(&args).await?;
    // What is cut ends early, with what was read until then.
    if done.is_cut { Ok(done) } else { done.well() }
}

/// The commit whose hash starts with `start`, unless there is none or more than one, or `author` leaves it out.
async fn commit_named(
    git: &Git,
    start: &str,
    author: Option<&str>,
) -> Result<Option<Commit>, GitError> {
    let object = format!("{start}^{{commit}}");
    let done = git
        .run(&["rev-parse", "--verify", "--quiet", &object])
        .await?;
    let id = String::from_utf8_lossy(&done.output).trim().to_owned();
    // A branch can have such a name too.
    if !done.is_well || !id.starts_with(&start.to_ascii_lowercase()) {
        return Ok(None);
    }
    let mut options = vec!["--no-walk"];
    options.extend(author);
    options.push(&id);
    let done = log_of(git, &options).await?;
    Ok(Commit::parse_all(&done.output).pop())
}

/// A part of the commits, the newest first.
#[derive(Debug, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Commits {
    pub commits: Vec<Commit>,
    /// How many to pass over for the next part, or nothing when this is the last one.
    pub next: Option<u32>,
}

/// What one commit says and did.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommitRead {
    pub commit: Commit,
    /// All of its message.
    pub message: String,
    /// The files that it changed, against the first of its parents.
    pub changes: Vec<GitChange>,
    /// Whether it changed more than is listed.
    pub is_cut: bool,
}
