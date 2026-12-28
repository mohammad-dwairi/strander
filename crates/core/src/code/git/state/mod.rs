//! What is checked out, and what was changed since the last commit.

mod status;

use std::collections::BTreeMap;
use std::path::Path;

use serde::Serialize;
use ts_rs::TS;

use super::Repository;
use super::failure::GitError;
use super::program::{Git, LONGEST_LIST};
use crate::foundation::values::Way;
use status::change;

/// The most changed files that are listed, and the most ignored ones.
pub(super) const MOST: usize = 5_000;

impl Repository {
    /// What is checked out, and what was changed since.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn state(&self) -> Result<GitState, GitError> {
        // A folder that is ignored as a whole is one entry, and Git does not look into it.
        self.status("--ignored=matching").await
    }

    /// The same without what Git ignores, which takes less time.
    ///
    /// # Errors
    ///
    /// Fails as [`Repository::state`] does.
    pub async fn changes(&self) -> Result<GitState, GitError> {
        self.status("--ignored=no").await
    }

    pub(in crate::code) async fn status(&self, ignored: &str) -> Result<GitState, GitError> {
        let git = Git::reading(&self.0).await?;
        let done = git
            .clone()
            .limit(LONGEST_LIST)
            .run(&[
                "status",
                "--porcelain=v2",
                "--branch",
                "-z",
                "--untracked-files=all",
                ignored,
                "--no-renames",
                // Else Git would run in each of them, with settings of their own.
                "--ignore-submodules=dirty",
            ])
            .await?;
        // What is cut ends early, with what was read until then.
        if !done.is_well && !done.is_cut {
            return Err(done.into());
        }
        Ok(GitState {
            is_half_done: self.is_half_done(&git).await?,
            ..GitState::parse(&done.output, done.is_cut)
        })
    }

    /// The state, unless the person has to finish something first.
    pub(super) async fn state_to_change(&self) -> Result<GitState, GitError> {
        let state = self.state().await?;
        if state.is_half_done {
            return Err(GitError::HalfDone);
        }
        Ok(state)
    }

    /// Whether a merge, a rebase or the like waits for the person to go on with it.
    pub(super) async fn is_half_done(&self, git: &Git) -> Result<bool, GitError> {
        let done = git
            .run(&["rev-parse", "--absolute-git-dir"])
            .await?
            .well()?;
        let own = String::from_utf8_lossy(&done.output).into_owned();
        let own = Path::new(own.trim_end_matches('\n'));
        let marks = [
            "MERGE_HEAD",
            "rebase-merge",
            "rebase-apply",
            "CHERRY_PICK_HEAD",
            "REVERT_HEAD",
        ];
        Ok(marks.iter().any(|mark| own.join(mark).exists()))
    }
}

/// What is checked out in a repository, and what was changed since the last commit.
#[derive(Debug, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GitState {
    /// The name of the last commit, or nothing before the first one.
    pub head: Option<String>,
    /// Nothing when a commit is checked out and no branch.
    pub branch: Option<String>,
    /// The branch of a remote that this one follows.
    pub upstream: Option<String>,
    /// How many commits it has that the remote has not, and the other way round, as far as was fetched.
    pub ahead: u32,
    pub behind: u32,
    /// By their ways.
    pub changes: Vec<GitChange>,
    /// Whether more was changed than is listed.
    pub is_cut: bool,
    /// The files and the folders that Git ignores, by their ways. What is in such a folder is not named.
    #[ts(type = "string[]")]
    pub ignored: Vec<Way>,
    /// Whether a merge, a rebase or the like waits for the person to go on with it.
    pub is_half_done: bool,
}

/// A file that is not as the last commit has it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GitChange {
    #[ts(type = "string")]
    pub path: Way,
    pub kind: ChangeKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ChangeKind {
    /// Git was never told of it.
    Untracked,
    Added,
    Modified,
    Removed,
    /// Two sides changed it, and nobody has said yet what stays.
    Conflicted,
}

impl GitState {
    pub(in crate::code) fn kind_of(&self, way: &Way) -> Option<ChangeKind> {
        let change = self.changes.iter().find(|change| change.path == *way);
        change.map(|change| change.kind)
    }

    /// Reads what `git status --porcelain=v2 --branch -z` says. The last entry of an answer that was cut is left out.
    pub(in crate::code) fn parse(output: &[u8], is_cut: bool) -> Self {
        let mut state = Self::default();
        let mut changes = BTreeMap::new();
        // Git names what is ignored after everything else.
        let mut is_changes_end = false;
        let end = output.iter().rposition(|byte| *byte == 0).unwrap_or(0);
        for entry in output[..end].split(|byte| *byte == 0) {
            // The page cannot name a file whose name is no text.
            let Ok(entry) = str::from_utf8(entry) else {
                continue;
            };
            if let Some(line) = entry.strip_prefix("# ") {
                state.read_header(line);
            } else if let Some(path) = entry.strip_prefix("! ") {
                // A folder ends with a slash.
                if state.ignored.len() < MOST
                    && let Ok(way) = Way::parse(path.trim_end_matches('/'))
                {
                    state.ignored.push(way);
                }
                is_changes_end = true;
            } else if let Some((path, kind)) = change(entry)
                && let Ok(way) = Way::parse(path)
            {
                // A file that Git was told to forget and that is still there is listed twice.
                let kind = match (changes.get(path), kind) {
                    (Some(ChangeKind::Removed), ChangeKind::Untracked) => ChangeKind::Modified,
                    _ => kind,
                };
                changes.insert(way.as_str().to_owned(), kind);
            }
        }
        state.is_cut = (is_cut && !is_changes_end) || changes.len() > MOST;
        state.changes = (changes.into_iter())
            .take(MOST)
            .filter_map(|(path, kind)| {
                let path = Way::parse(&path).ok()?;
                Some(GitChange { path, kind })
            })
            .collect();
        state
    }

    fn read_header(&mut self, line: &str) {
        let Some((name, value)) = line.split_once(' ') else {
            return;
        };
        match name {
            "branch.oid" if value != "(initial)" => self.head = Some(value.to_owned()),
            "branch.head" if value != "(detached)" => self.branch = Some(value.to_owned()),
            "branch.upstream" => self.upstream = Some(value.to_owned()),
            "branch.ab" => {
                let mut counts = (value.split(' ')).map(|count| count[1..].parse().unwrap_or(0));
                self.ahead = counts.next().unwrap_or(0);
                self.behind = counts.next().unwrap_or(0);
            }
            _ => {}
        }
    }
}
