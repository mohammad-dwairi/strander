//! The pull requests themselves: what each one says and changes, and a new one that the person creates.

use serde::Deserialize;
use strander_core::code::git::{BranchName, FileStates};
use strander_core::code::github::{
    self, CommitOnGitHub, GitHub, NewPullRequest, PullRequest, PullRequestFiles, PullRequestRead,
    PullRequestStart, PullRequests, WrittenAddress,
};
use strander_core::foundation::values::{CommitId, List, Way};
use strander_core::records::{Records, TourOfPullRequest};
use tauri::State;
use tauri::ipc::Response;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::code::{CodebaseOfProject, PullRequestOfCodebase};
use crate::commands::error::CommandError;

/// The most pull requests that are asked for at once.
const MOST_AT_ONCE: usize = 100;

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NumbersOfPullRequests {
    codebase: CodebaseOfProject,
    #[ts(type = "number[]")]
    numbers: List<u32, MOST_AT_ONCE>,
}

/// A pull request to look at before it is created.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct StartOfPullRequest {
    codebase: CodebaseOfProject,
    /// The branch that it would be merged into, or null for the main one of the repository.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    into: Option<BranchName>,
}

/// A pull request to create.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PullRequestToCreate {
    codebase: CodebaseOfProject,
    new: NewPullRequest,
}

/// The files of a pull request to list, as it was read.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct FilesOfPullRequest {
    codebase: CodebaseOfProject,
    number: u32,
    #[ts(type = "string")]
    base: CommitId,
    #[ts(type = "string")]
    head: CommitId,
}

/// A commit of a pull request, by its whole hash.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CommitToRead {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    commit: CommitId,
}

/// An image to show in the text of a pull request.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ImageOfPullRequest {
    codebase: CodebaseOfProject,
    /// As the text says it. One that does not lead to GitHub's own servers is asked nothing.
    #[ts(type = "string")]
    address: WrittenAddress,
}

/// A file to read at the commit that a pull request is compared with, and at its last one.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct FileStatesOfPullRequest {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    base: CommitId,
    #[ts(type = "string")]
    head: CommitId,
    #[ts(type = "string")]
    path: Way,
    /// The name that it had before, when it has another one.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    path_before: Option<Way>,
}

/// The open pull requests of a codebase.
#[tauri::command]
pub async fn list_pull_requests(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<CodebaseOfProject>,
) -> Result<PullRequests, CommandError> {
    let Checked(args) = args;
    let repository = args.on_github(&records).await?;
    Ok(github.pull_requests(&repository).await?)
}

/// What the pull requests come to that tickets are linked to.
#[tauri::command]
pub async fn list_pull_requests_by_number(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<NumbersOfPullRequests>,
) -> Result<Vec<PullRequest>, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    Ok(github
        .pull_requests_by_number(&repository, args.numbers.as_slice())
        .await?)
}

/// A pull request with its checks, its commits and what was said about it.
#[tauri::command]
pub async fn read_pull_request(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<PullRequestOfCodebase>,
) -> Result<PullRequestRead, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    Ok(github.pull_request(&repository, args.number).await?)
}

/// The files that a pull request changes.
#[tauri::command]
pub async fn list_pull_request_files(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<FilesOfPullRequest>,
) -> Result<PullRequestFiles, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    Ok(github
        .files(&repository, args.number, &args.base, &args.head)
        .await?)
}

/// What a commit of a pull request says and changes. The codebase here can be without it.
#[tauri::command]
pub async fn read_pull_request_commit(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<CommitToRead>,
) -> Result<CommitOnGitHub, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    Ok(github.commit(&repository, &args.commit).await?)
}

/// The text of a file before a pull request and after it.
#[tauri::command]
pub async fn read_pull_request_file(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<FileStatesOfPullRequest>,
) -> Result<FileStates, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    let before = args.path_before.as_ref().unwrap_or(&args.path);
    Ok(github
        .file(&repository, (&args.base, before), (&args.head, &args.path))
        .await?)
}

/// The tours in the project that lead through a pull request. GitHub is asked nothing.
#[tauri::command]
pub async fn list_tours_of_pull_request(
    records: State<'_, Records>,
    args: Checked<PullRequestOfCodebase>,
) -> Result<Vec<TourOfPullRequest>, CommandError> {
    let Checked(PullRequestOfCodebase { codebase, number }) = args;
    let repository = codebase.on_github(&records).await?;
    let (workspace, project) = (codebase.workspace_id, codebase.project_id);
    Ok(records
        .list_tours_of_pull_request(workspace, project, repository, number)
        .await?)
}

/// An image that a text of a pull request names, as its bytes. Which addresses lead to one is for the core to say.
#[tauri::command]
pub async fn read_pull_request_image(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<ImageOfPullRequest>,
) -> Result<Response, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    let image = github.image(&repository, &args.address).await?;
    Ok(Response::new(image))
}

/// What a pull request of the branch that is checked out would say, or what stands in its way. Nothing is written for it.
#[tauri::command]
pub async fn start_pull_request(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<StartOfPullRequest>,
) -> Result<PullRequestStart, CommandError> {
    let Checked(args) = args;
    let codebase = args.codebase.find(&records).await?;
    Ok(github::start(&github, &codebase, args.into.as_ref()).await?)
}

/// Creates a pull request on GitHub, because the person asked for it, and gives its number.
#[tauri::command]
pub async fn create_pull_request(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<PullRequestToCreate>,
) -> Result<u32, CommandError> {
    let Checked(args) = args;
    let codebase = args.codebase.find(&records).await?;
    Ok(github::create(&github, &codebase, &args.new).await?)
}
