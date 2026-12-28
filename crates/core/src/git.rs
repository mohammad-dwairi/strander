//! Git in a codebase: what was changed since the last commit, commits, branches, and what goes to and comes from a remote.
//!
//! Everything is done by the person's own Git, with their settings and their keys, so it does here what it does in a
//! terminal. It runs in the folder of a codebase alone, and only when Git's own folder is right in it: a repository around
//! the codebase is another one, which the person did not link. Whoever asks names files by their way and a branch by its
//! name, and never an option of Git.
//!
//! What is read again and again, without the person asking for it, starts no other program: see [`run`]. What the person asks
//! for, such as a commit, runs the hooks of the repository as it does everywhere.

mod blame;
mod branch;
mod log;
mod run;
mod state;
mod worktree;

use std::path::{Path, PathBuf};

use serde::de::Error as _;
use serde::{Deserialize, Deserializer};
use tokio::task;
use ts_rs::TS;

use crate::code::{Code, CodeError, LARGEST_FILE, Way, plain_text};
use crate::programs::{Done, words};
use crate::values::{Line, Text};
pub use blame::{Blame, BlamedCommit, BlamedLines};
pub use branch::{Branch, BranchName};
pub use log::{Commit, CommitId, CommitLabel, CommitRead, Commits, FileStates, LabelKind};
use run::Git as Program;
pub use state::{ChangeKind, GitChange, GitState};
pub use worktree::{Worktree, WorktreeId};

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

    async fn status(&self, ignored: &str) -> Result<GitState, GitError> {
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

    /// The text of the file at `way` in the last commit, or nothing when it is not in it.
    ///
    /// # Errors
    ///
    /// Fails when it is too large or no text.
    pub async fn committed(&self, way: &Way) -> Result<Option<String>, GitError> {
        text_at(&Program::reading(&self.0).await?, "HEAD", way).await
    }

    /// The text of the file at `way` before a commit and after it.
    ///
    /// # Errors
    ///
    /// Fails when one of them is too large or no text.
    pub async fn file_of_commit(&self, id: &CommitId, way: &Way) -> Result<FileStates, GitError> {
        let git = Program::reading(&self.0).await?;
        Ok(FileStates {
            before: text_at(&git, &format!("{}^1", id.as_str()), way).await?,
            after: text_at(&git, id.as_str(), way).await?,
        })
    }

    /// Which commit wrote each line of the file at `way`, as the commit `id` has it. Lines are followed to the names that the file
    /// had before.
    ///
    /// # Errors
    ///
    /// Fails when the file is not in the commit, and when there is too much to say of it.
    pub async fn blame(&self, id: &CommitId, way: &Way) -> Result<Blame, GitError> {
        let git = Program::reading(&self.0).await?.limit(LONGEST_LIST);
        let args = [
            "blame",
            "--incremental",
            // Else the settings of a repository could have it start a program for each state of the file.
            "--no-textconv",
            "--encoding=UTF-8",
            id.as_str(),
            "--",
            way.as_str(),
        ];
        let done = git.run(&args).await?;
        if done.is_cut {
            return Err(CodeError::TooLarge.into());
        }
        Ok(Blame::parse(&done.well()?.output))
    }

    /// The worktrees of the repository, the main one first, with the last commit of each. It is read in the folder of this
    /// one, and nothing is read in the others.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn worktrees(&self) -> Result<Vec<Worktree>, GitError> {
        let git = Program::reading(&self.0).await?;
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
        let git = Program::reading(&self.0).await?;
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
        let git = Program::reading(&self.0).await?;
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

    async fn named_worktrees(&self, git: &Program) -> Result<Vec<Worktree>, GitError> {
        let list = ["worktree", "list", "--porcelain", "-z"];
        let done = git.run(&list).await?;
        if !done.is_well && !done.is_cut {
            return Err(done.into());
        }
        Ok(Worktree::parse_all(&done.output, &self.0))
    }

    /// The text of the file at `way` in the last commit, and as it is on the disk by now.
    ///
    /// # Errors
    ///
    /// Fails when one of them is too large or no text.
    pub async fn file_now(&self, way: &Way) -> Result<FileStates, GitError> {
        let after = match Code::new(&self.0).read(way.clone(), None).await {
            Ok(file) => file.map(|file| file.text),
            Err(CodeError::NotFound) => None,
            Err(error) => return Err(error.into()),
        };
        Ok(FileStates {
            before: self.committed(way).await?,
            after,
        })
    }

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
        let git = Program::reading(&self.0).await?;
        let find = find.map(Line::as_str);
        let author = author.map(|author| format!("--author={}", author.as_str()));
        let named = match find.filter(|find| log::is_hash(find)) {
            Some(start) => commit_named(&git, start, author.as_deref()).await?,
            None => None,
        };
        let count = format!("--max-count={}", log::PART + 1);
        let skipped = format!("--skip={skip}");
        let grep = find.map(|find| format!("--grep={find}"));
        let mut options = vec![&*count, &*skipped];
        options.extend(grep.as_deref());
        options.extend(author.as_deref());
        options.extend(from.iter().map(String::as_str));
        let done = log_of(&git, &options).await?;
        let mut commits = Commit::parse_all(&done.output);
        let has_more = done.is_cut || commits.len() > log::PART;
        commits.truncate(log::PART);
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
        let git = Program::reading(&self.0).await?;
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
        let (changes, is_cut) = log::changes(&done.output, done.is_cut);
        Ok(CommitRead {
            commit,
            message: log::message(&message.output),
            changes,
            is_cut,
        })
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

    /// The branches here and those of the remotes, the ones with the newest commit first.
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
        Program::acting(&self.0)?.run(&args).await?.well()?;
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
        let git = Program::acting(&self.0)?;
        let check = ["check-ref-format", "--branch", name.as_str()];
        if !git.run(&check).await?.is_well {
            return Err(GitError::NoBranchName);
        }
        let mut args = vec!["switch", "--no-track", "--create", name.as_str()];
        args.extend(at.map(CommitId::as_str));
        git.run(&args).await?.well()?;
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
    pub(crate) async fn remote(&self) -> Result<String, GitError> {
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

    /// The remotes, each with its name and the address that is fetched from. It can have a key in it.
    ///
    /// # Errors
    ///
    /// Fails when Git is not there or refuses the repository.
    pub async fn remotes(&self) -> Result<Vec<(String, String)>, GitError> {
        let git = Program::reading(&self.0).await?;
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

/// Says of commits what a list shows of them.
async fn log_of(git: &Program, options: &[&str]) -> Result<Done, GitError> {
    let format = format!("--format={}", log::FIELDS);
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
    git: &Program,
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

/// The text of the file at `way` as `commit` has it, or nothing when it is not in it.
async fn text_at(git: &Program, commit: &str, way: &Way) -> Result<Option<String>, GitError> {
    let limit = usize::try_from(LARGEST_FILE).unwrap_or(usize::MAX);
    let object = format!("{commit}:{}", way.as_str());
    let git = git.clone().limit(limit);
    let done = git.run(&["cat-file", "blob", &object]).await?;
    if done.is_cut {
        return Err(CodeError::TooLarge.into());
    }
    if !done.is_well {
        return Ok(None);
    }
    Ok(Some(plain_text(done.output)?))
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
    #[error("There is no such worktree.")]
    NoWorktree,
    #[error("The person did not let Strander read the worktrees.")]
    WorktreesNotAllowed,
    #[error("There is no such commit.")]
    NoCommit,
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

#[cfg(test)]
mod tests {
    use super::*;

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
