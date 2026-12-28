//! Git in the codebases of a project. The page names a codebase by its id, a file by its way in it and a branch by its
//! name, and never what Git runs.

use serde::Deserialize;
use strander_core::code::Way;
use strander_core::git::{
    Blame, Branch, BranchName, CommitId, CommitRead, Commits, FileStates, GitError, GitState,
    Message, PullKind, Repository, Worktree, WorktreeId,
};
use strander_core::records::Records;
use strander_core::values::{Line, List};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::code::CodebaseOfProject;
use crate::commands::error::CommandError;
use crate::system::dialogs::FolderChoice;

/// A file to read as the last commit has it.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CommittedFile {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
}

/// Which commits to list.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CommitsOfCodebase {
    codebase: CodebaseOfProject,
    /// Those of one branch, or of every branch and tag.
    #[ts(type = "string | null")]
    branch: Option<BranchName>,
    /// What their message has in it, or the start of the hash of one, or nothing for all of them.
    #[ts(type = "string | null")]
    find: Option<Line<250>>,
    /// What the name or the address of their author has in it, or nothing for everybody.
    #[ts(type = "string | null")]
    author: Option<Line<250>>,
    /// How many of them to pass over.
    skip: u32,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CommitOfCodebase {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    commit: CommitId,
}

/// A file as a commit has it.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct FileOfCommit {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    commit: CommitId,
    #[ts(type = "string")]
    path: Way,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct WorktreeOfCodebase {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    worktree: WorktreeId,
}

/// A file to read as the last commit in a worktree has it, and as it is there by now.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct FileOfWorktree {
    worktree: WorktreeOfCodebase,
    #[ts(type = "string")]
    path: Way,
}

/// The files to commit, as they are on the disk, and what the commit says.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewCommit {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    message: Message,
    #[ts(type = "string[]")]
    paths: List<Way, 5_000>,
}

/// The files to put back as the last commit has them.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct Rollback {
    codebase: CodebaseOfProject,
    #[ts(type = "string[]")]
    paths: List<Way, 5_000>,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct BranchOfCodebase {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    name: BranchName,
}

/// A branch to start.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewBranch {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    name: BranchName,
    /// The commit that it starts at, or nothing for what is checked out.
    #[ts(type = "string | null")]
    at: Option<CommitId>,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct Pull {
    codebase: CodebaseOfProject,
    kind: PullKind,
}

impl CodebaseOfProject {
    async fn repository(&self, records: &Records) -> Result<Repository, CommandError> {
        let codebase = self.find(records).await?;
        let repository = Repository::at(codebase.folder.as_path());
        Ok(repository.ok_or(GitError::NoRepository)?)
    }
}

impl WorktreeOfCodebase {
    /// The repository in the worktree, when the person lets Strander read it. The folder that they linked needs no more.
    async fn repository(
        &self,
        records: &Records,
        folders: &FolderChoice,
    ) -> Result<Repository, CommandError> {
        let codebase = self.codebase.find(records).await?;
        let linked = codebase.folder.as_path();
        let repository = Repository::at(linked).ok_or(GitError::NoRepository)?;
        let folder = repository.worktree(&self.worktree).await;
        if !codebase.reads_worktrees && !folder.as_ref().is_ok_and(|folder| folder == linked) {
            return Err(GitError::WorktreesNotAllowed.into());
        }
        // Not one that nobody could link either, such as one with Strander's own files.
        let folder = (folders.check(&folder?)).map_err(|_| GitError::NoWorktree)?;
        Ok(Repository::at(folder.as_path()).ok_or(GitError::NoWorktree)?)
    }
}

/// What was changed in a codebase since its last commit, or nothing when it has no Git.
#[tauri::command]
pub async fn read_git_state(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<Option<GitState>, CommandError> {
    let Checked(args) = args;
    let codebase = args.find(&records).await?;
    let Some(repository) = Repository::at(codebase.folder.as_path()) else {
        return Ok(None);
    };
    Ok(Some(repository.state().await?))
}

/// The text of a file in the last commit, or nothing when it is not in it.
#[tauri::command]
pub async fn read_committed_file(
    records: State<'_, Records>,
    args: Checked<CommittedFile>,
) -> Result<Option<String>, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.committed(&args.path).await?)
}

/// A part of the commits of a codebase, the newest first.
#[tauri::command]
pub async fn list_commits(
    records: State<'_, Records>,
    args: Checked<CommitsOfCodebase>,
) -> Result<Commits, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository
        .commits(
            args.branch.as_ref(),
            args.find.as_ref(),
            args.author.as_ref(),
            args.skip,
        )
        .await?)
}

/// What a commit says, and which files it changed.
#[tauri::command]
pub async fn read_commit(
    records: State<'_, Records>,
    args: Checked<CommitOfCodebase>,
) -> Result<CommitRead, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.commit_read(&args.commit).await?)
}

/// The text of a file before a commit and after it.
#[tauri::command]
pub async fn read_commit_file(
    records: State<'_, Records>,
    args: Checked<FileOfCommit>,
) -> Result<FileStates, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.file_of_commit(&args.commit, &args.path).await?)
}

/// Which commit wrote each line of a file, as one commit has the file.
#[tauri::command]
pub async fn read_blame(
    records: State<'_, Records>,
    args: Checked<FileOfCommit>,
) -> Result<Blame, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.blame(&args.commit, &args.path).await?)
}

/// The worktrees of a codebase, as its repository names them.
#[tauri::command]
pub async fn list_worktrees(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<Vec<Worktree>, CommandError> {
    let Checked(args) = args;
    Ok(args.repository(&records).await?.worktrees().await?)
}

/// What was changed in a worktree since its last commit.
#[tauri::command]
pub async fn read_worktree(
    records: State<'_, Records>,
    folders: State<'_, FolderChoice>,
    args: Checked<WorktreeOfCodebase>,
) -> Result<GitState, CommandError> {
    let Checked(args) = args;
    let repository = args.repository(&records, &folders).await?;
    Ok(repository.changes().await?)
}

/// The text of a file of a worktree in its last commit, and as it is by now.
#[tauri::command]
pub async fn read_worktree_file(
    records: State<'_, Records>,
    folders: State<'_, FolderChoice>,
    args: Checked<FileOfWorktree>,
) -> Result<FileStates, CommandError> {
    let Checked(args) = args;
    let repository = args.worktree.repository(&records, &folders).await?;
    Ok(repository.file_now(&args.path).await?)
}

/// Commits files of a codebase, and nothing else that was changed.
#[tauri::command]
pub async fn commit_files(
    records: State<'_, Records>,
    args: Checked<NewCommit>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository
        .commit(&args.message, args.paths.as_slice())
        .await?)
}

/// Puts files of a codebase back as the last commit has them. What was changed in them is lost.
#[tauri::command]
pub async fn rollback_files(
    records: State<'_, Records>,
    args: Checked<Rollback>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.roll_back(args.paths.as_slice()).await?)
}

/// Every branch, here and of the remotes.
#[tauri::command]
pub async fn list_branches(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<Vec<Branch>, CommandError> {
    let Checked(args) = args;
    Ok(args.repository(&records).await?.branches().await?)
}

/// Starts a branch at what is checked out, and checks it out.
#[tauri::command]
pub async fn create_branch(
    records: State<'_, Records>,
    args: Checked<NewBranch>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository
        .create_branch(&args.name, args.at.as_ref())
        .await?)
}

/// Checks out a branch.
#[tauri::command]
pub async fn switch_branch(
    records: State<'_, Records>,
    args: Checked<BranchOfCodebase>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.switch(&args.name).await?)
}

/// Asks the remote what is new there.
#[tauri::command]
pub async fn fetch_commits(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(args.repository(&records).await?.fetch().await?)
}

/// Takes over what the remote has.
#[tauri::command]
pub async fn pull_commits(
    records: State<'_, Records>,
    args: Checked<Pull>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.pull(args.kind).await?)
}

/// Sends the commits of the branch to the remote.
#[tauri::command]
pub async fn push_commits(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(args.repository(&records).await?.push().await?)
}
