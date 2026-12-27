//! Git in the codebases of a project. The page names a codebase by its id, a file by its way in it and a branch by its
//! name, and never what Git runs.

use serde::Deserialize;
use strander_core::code::Way;
use strander_core::git::{Branch, BranchName, GitError, GitState, Message, PullKind, Repository};
use strander_core::records::Records;
use strander_core::values::List;
use tauri::State;
use ts_rs::TS;

use super::arguments::Checked;
use super::codebases::CodebaseOfProject;
use super::error::CommandError;

/// A file to read as the last commit has it.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CommittedFile {
    codebase: CodebaseOfProject,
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

/// Every branch that can be checked out.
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
    args: Checked<BranchOfCodebase>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.repository(&records).await?;
    Ok(repository.create_branch(&args.name).await?)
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
