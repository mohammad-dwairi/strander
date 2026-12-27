//! Git in a codebase: what was changed since the last commit, commits, branches, and what goes to and comes from a remote.
//!
//! Everything is done by the person's own Git, with their settings and their keys, so it does here what it does in a
//! terminal. It runs in the folder of a codebase alone, and only when Git's own folder is right in it: a repository around
//! the codebase is another one, which the person did not link. Whoever asks names files by their way and a branch by its
//! name, and never an option of Git.
//!
//! What is read again and again, without the person asking for it, starts no other program: see [`run`]. What the person asks
//! for, such as a commit, runs the hooks of the repository as it does everywhere.

mod branch;
mod run;
mod state;

use std::path::{Path, PathBuf};

use serde::de::Error as _;
use serde::{Deserialize, Deserializer};
use ts_rs::TS;

use crate::code::{CodeError, LARGEST_FILE, Way, plain_text};
use crate::values::Text;
pub use branch::{Branch, BranchName};
use run::{Done, Git as Program};
pub use state::{ChangeKind, GitChange, GitState};

/// How much Git may say about the files that were changed, in bytes.
const LONGEST_LIST: usize = 8 * 1024 * 1024;
/// How much of anything else that it says is read.
const LONGEST_ANSWER: usize = 1024 * 1024;
/// How much of what Git said reaches the person, from its end.
const LONGEST_WORDS: usize = 4_000;

/// The repository in the folder of a codebase.
#[derive(Debug, Clone)]
pub struct Repository(PathBuf);

/// What a commit says: at least one letter.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Message(Text<20_000>);

impl<'de> Deserialize<'de> for Message {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = Text::deserialize(deserializer)?;
        if text.as_str().is_empty() {
            return Err(D::Error::custom("a commit has no message"));
        }
        Ok(Self(text))
    }
}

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
    /// The repository in `folder`, or nothing when Git's own folder is not right in it.
    pub fn at(folder: &Path) -> Option<Self> {
        // In a further working tree it is a file that says where it is.
        (folder.join(".git").symlink_metadata().is_ok()).then(|| Self(folder.to_owned()))
    }

    /// What is checked out, and what was changed since.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn state(&self) -> Result<GitState, GitError> {
        let git = Program::reading(&self.0).await?;
        let done = git
            .clone()
            .limit(LONGEST_LIST)
            .run(&[
                "status",
                "--porcelain=v2",
                "--branch",
                "-z",
                "--untracked-files=all",
                // A folder that is ignored as a whole is one entry, and Git does not look into it.
                "--ignored=matching",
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

    /// The text of the file at `way` in the last commit, or nothing when it is not in it.
    ///
    /// # Errors
    ///
    /// Fails when it is too large or no text.
    pub async fn committed(&self, way: &Way) -> Result<Option<String>, GitError> {
        let limit = usize::try_from(LARGEST_FILE).unwrap_or(usize::MAX);
        let object = format!("HEAD:{}", way.as_str());
        let done = Program::reading(&self.0)
            .await?
            .limit(limit)
            .run(&["cat-file", "blob", &object])
            .await?;
        if done.is_cut {
            return Err(CodeError::TooLarge.into());
        }
        if !done.is_well {
            return Ok(None);
        }
        Ok(Some(plain_text(done.output)?))
    }

    /// Commits the files at `ways` as they are on the disk, and nothing else. What else is staged stays so.
    ///
    /// # Errors
    ///
    /// Fails when Git or a hook of the repository refuses it. Nothing is committed then.
    pub async fn commit(&self, message: &Message, ways: &[Way]) -> Result<(), GitError> {
        let state = self.state_to_change().await?;
        // Without a name of a file, Git would take what is staged.
        if ways.is_empty() {
            return Err(GitError::Nothing);
        }
        let new: Vec<_> = (ways.iter())
            .filter(|way| state.kind_of(way) == Some(ChangeKind::Untracked))
            .collect();
        let git = Program::acting(&self.0)?;
        if !new.is_empty() {
            // Git commits only what it knows by name.
            let add = ["add", "--intent-to-add", FROM_INPUT, WITH_NULLS];
            git.clone().input(paths(&new)).run(&add).await?.well()?;
        }
        let message = format!("--message={}", message.0.as_str());
        let commit = ["commit", "--only", &message, FROM_INPUT, WITH_NULLS];
        let all: Vec<_> = ways.iter().collect();
        let done = git.clone().input(paths(&all)).run(&commit).await;
        let failed = match done.and_then(Done::well) {
            Ok(_) => return Ok(()),
            Err(error) => error,
        };
        if !new.is_empty() && state.head.is_some() {
            // They were not known before, and are not now.
            let reset = ["reset", "--quiet", FROM_INPUT, WITH_NULLS];
            git.input(paths(&new)).run(&reset).await?;
        }
        Err(failed)
    }

    /// Puts the files at `ways` back as the last commit has them, and leaves every other one. One that the last commit has not
    /// stays on the disk, and Git forgets it.
    ///
    /// # Errors
    ///
    /// Fails when none of the files was changed, and when Git refuses it.
    pub async fn roll_back(&self, ways: &[Way]) -> Result<(), GitError> {
        let state = self.state_to_change().await?;
        // Only what is a changed file by now: the way of a folder would take everything in it.
        let of_kind = |kinds: &[ChangeKind]| -> Vec<&Way> {
            let is_so = |way: &&Way| state.kind_of(way).is_some_and(|kind| kinds.contains(&kind));
            ways.iter().filter(is_so).collect()
        };
        let added = of_kind(&[ChangeKind::Added]);
        let committed = of_kind(&[ChangeKind::Modified, ChangeKind::Removed]);
        if added.is_empty() && committed.is_empty() {
            return Err(GitError::Nothing);
        }
        let git = Program::acting(&self.0)?;
        if !added.is_empty() {
            let reset = ["reset", "--quiet", FROM_INPUT, WITH_NULLS];
            git.clone().input(paths(&added)).run(&reset).await?.well()?;
        }
        if !committed.is_empty() {
            let restore = [
                "restore",
                "--source=HEAD",
                "--staged",
                "--worktree",
                FROM_INPUT,
                WITH_NULLS,
            ];
            git.input(paths(&committed)).run(&restore).await?.well()?;
        }
        Ok(())
    }

    /// The branches here, and those of the remotes that are not here yet, the ones with the newest commit first.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn branches(&self) -> Result<Vec<Branch>, GitError> {
        let done = Program::reading(&self.0)
            .await?
            .run(&[
                "for-each-ref",
                "--sort=-committerdate",
                "--count=1000",
                "--format=%(refname)%00%(symref)",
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
        Program::acting(&self.0)?.run(&args).await?.well()?;
        Ok(())
    }

    /// Starts a branch at what is checked out, and checks it out.
    ///
    /// # Errors
    ///
    /// Fails when there is one of that name, and when Git takes no such name.
    pub async fn create_branch(&self, name: &BranchName) -> Result<(), GitError> {
        self.state_to_change().await?;
        let git = Program::acting(&self.0)?;
        let check = ["check-ref-format", "--branch", name.as_str()];
        if !git.run(&check).await?.is_well {
            return Err(GitError::NoBranchName);
        }
        git.run(&["switch", "--create", name.as_str()])
            .await?
            .well()?;
        Ok(())
    }

    /// Asks the remote what is new there, and changes no file.
    ///
    /// # Errors
    ///
    /// Fails when the remote cannot be reached.
    pub async fn fetch(&self) -> Result<(), GitError> {
        self.remote().await?;
        let git = Program::acting(&self.0)?.over_the_network();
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
        let git = Program::acting(&self.0)?.over_the_network();
        let args: &[&str] = match kind {
            PullKind::Usual => &["pull", "--no-edit"],
            PullKind::Merge => &["pull", "--no-edit", "--no-rebase", "--ff"],
            PullKind::Rebase => &["pull", "--rebase"],
        };
        let done = git.run(args).await;
        let Err(error) = done.and_then(Done::well) else {
            return Ok(());
        };
        // It was not half done before, so this is what the pull began.
        if self.is_half_done(&git).await? {
            for abort in [["merge", "--abort"], ["rebase", "--abort"]] {
                git.run(&abort).await?;
            }
            return Err(GitError::Conflict);
        }
        Err(error)
    }

    /// Sends the commits of the branch to its remote. A branch that follows none yet follows the one of the same name then.
    ///
    /// # Errors
    ///
    /// Fails when the remote cannot be reached, and when it has commits that are not here.
    pub async fn push(&self) -> Result<(), GitError> {
        let state = self.state().await?;
        let git = Program::acting(&self.0)?.over_the_network();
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

    /// The remote that a new branch goes to.
    async fn remote(&self) -> Result<String, GitError> {
        let done = Program::reading(&self.0).await?.run(&["remote"]).await?;
        let output = String::from_utf8_lossy(&done.well()?.output).into_owned();
        let mut names = output.lines().filter(|name| !name.starts_with('-'));
        let first = names.next().ok_or(GitError::NoRemote)?.to_owned();
        Ok(if names.any(|name| name == "origin") {
            "origin".into()
        } else {
            first
        })
    }

    /// The state, unless the person has to finish something first.
    async fn state_to_change(&self) -> Result<GitState, GitError> {
        let state = self.state().await?;
        if state.is_half_done {
            return Err(GitError::HalfDone);
        }
        Ok(state)
    }

    /// Whether a merge, a rebase or the like waits for the person to go on with it.
    async fn is_half_done(&self, git: &Program) -> Result<bool, GitError> {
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

/// Git reads which files are meant from its input, where there can be any number of them.
const FROM_INPUT: &str = "--pathspec-from-file=-";
const WITH_NULLS: &str = "--pathspec-file-nul";

fn paths(ways: &[&Way]) -> Vec<u8> {
    let names = ways.iter().map(|way| format!("{}\0", way.as_str()));
    names.collect::<String>().into_bytes()
}

/// Why Git did not do what was asked.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum GitError {
    #[error("Git is not installed.")]
    Missing,
    #[error("There is no Git in the folder of the codebase.")]
    NoRepository,
    #[error("A merge or a rebase is not finished.")]
    HalfDone,
    #[error("Git does not know who commits.")]
    NoIdentity,
    #[error("There is nothing to commit in the files.")]
    Nothing,
    #[error("There is no such branch.")]
    NoBranch,
    #[error("Git takes no such name for a branch.")]
    NoBranchName,
    #[error("There is a branch of that name already.")]
    BranchTaken,
    #[error("Something that is not committed would be lost.")]
    WouldOverwrite,
    #[error("The repository has no remote.")]
    NoRemote,
    #[error("The branch follows none of the remote.")]
    NoUpstream,
    #[error("The remote cannot be reached.")]
    Unreachable,
    #[error("The remote did not let the person in.")]
    NotAllowed,
    #[error("The remote has commits that are not here.")]
    Behind,
    #[error("Both sides have commits of their own.")]
    Diverged,
    #[error("Both sides changed the same lines.")]
    Conflict,
    #[error("Git took too long.")]
    TooSlow,
    /// With what Git said, which is for the person and never for the log.
    #[error("Git refused it.")]
    Refused(String),
    #[error(transparent)]
    Code(#[from] CodeError),
    #[error("Git could not be started: {0}")]
    System(String),
}

impl Done {
    /// What Git did, unless it failed.
    fn well(self) -> Result<Self, GitError> {
        if self.is_well {
            Ok(self)
        } else {
            Err(self.into())
        }
    }
}

/// What Git says in a failure, and what that means.
type Reason = (&'static [&'static str], fn() -> GitError);

/// What Git says for each failure that a person can do something about. The first that fits counts.
const REASONS: &[Reason] = &[
    (
        &[
            "Please tell me who you are",
            "empty ident name",
            "unable to auto-detect email",
        ],
        || GitError::NoIdentity,
    ),
    (
        &[
            "Authentication failed",
            "Permission denied (",
            "Host key verification failed",
            "could not read Username",
            "could not read Password",
            "unable to read askpass",
            "terminal prompts disabled",
        ],
        || GitError::NotAllowed,
    ),
    (&["(fetch first)", "(non-fast-forward)"], || {
        GitError::Behind
    }),
    (
        &[
            "Need to specify how to reconcile",
            "Not possible to fast-forward",
        ],
        || GitError::Diverged,
    ),
    (
        &[
            "would be overwritten by",
            "cannot pull with rebase",
            "cannot rebase",
        ],
        || GitError::WouldOverwrite,
    ),
    (&["There is no tracking information"], || {
        GitError::NoUpstream
    }),
    (&["no such ref was fetched"], || GitError::NoUpstream),
    (&["a branch named '"], || GitError::BranchTaken),
    (
        &[
            "nothing to commit",
            "no changes added to commit",
            "nothing added to commit",
        ],
        || GitError::Nothing,
    ),
    (
        &[
            "Could not resolve host",
            "unable to access '",
            "Could not read from remote repository",
            "does not appear to be a git repository",
        ],
        || GitError::Unreachable,
    ),
];

impl From<Done> for GitError {
    fn from(done: Done) -> Self {
        let said = [&done.output, &done.errors].map(|said| words(said));
        let has = |sign: &&str| said.iter().any(|said| said.contains(*sign));
        let known = REASONS.iter().find(|(signs, _)| signs.iter().any(&has));
        if let Some((_, reason)) = known {
            return reason();
        }
        let said = said.map(|said| said.trim().to_owned());
        let said = said.into_iter().filter(|said| !said.is_empty());
        let said = said.collect::<Vec<_>>().join("\n");
        let start = said.chars().count().saturating_sub(LONGEST_WORDS);
        Self::Refused(said.chars().skip(start).collect())
    }
}

/// What a program wrote for a terminal, without the signs that colour it or move the cursor.
fn words(bytes: &[u8]) -> String {
    let text = String::from_utf8_lossy(bytes).replace("\r\n", "\n");
    let mut plain = String::with_capacity(text.len());
    let mut signs = text.chars();
    while let Some(sign) = signs.next() {
        match sign {
            '\u{1b}' => {
                if signs.next() == Some('[') {
                    signs.find(|sign| ('@'..='~').contains(sign));
                }
            }
            // A line that is written over, as the progress of a push is.
            '\r' => plain.truncate(plain.rfind('\n').map_or(0, |end| end + 1)),
            '\n' | '\t' => plain.push(sign),
            sign if sign.is_control() => {}
            sign => plain.push(sign),
        }
    }
    plain
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_leave_out_what_only_a_terminal_reads() {
        let said = "\u{1b}[31merror\u{1b}[0m: no\r\nCounting 10%\rCounting 100%\ndone\u{7}\n";

        assert_eq!(words(said.as_bytes()), "error: no\nCounting 100%\ndone\n");
    }

    #[test]
    fn should_give_the_end_of_what_git_said_when_the_reason_is_unknown() {
        let done = Done {
            is_well: false,
            is_cut: false,
            output: b"lint\n".to_vec(),
            errors: format!("{}end\n", "x".repeat(LONGEST_WORDS)).into_bytes(),
        };

        let GitError::Refused(said) = done.into() else {
            panic!("the reason is unknown");
        };
        assert_eq!(said.chars().count(), LONGEST_WORDS);
        assert!(said.ends_with("xend"));
    }
}
