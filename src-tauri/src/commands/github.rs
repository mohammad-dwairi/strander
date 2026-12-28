//! The pull requests of the codebases of a project. The page names a codebase by its id, a pull request by its number and a
//! file by its way, and never a repository to ask about that its Git does not name.

use std::io;

use serde::Deserialize;
use strander_core::code::Way;
use strander_core::git::{BranchName, CommitId, FileStates};
use strander_core::github::{
    self, GitHub, GitHubError, GitHubPlace, GitHubRepository, NewPullRequest, PullRequest,
    PullRequestFiles, PullRequestRead, PullRequestStart, PullRequests, Verdict,
};
use strander_core::records::{
    Codebase, CommentText, LinkedTicket, Records, Review, ReviewAt, ReviewSpot, Ticket, TrackerAt,
};
use strander_core::values::{Id, List, Text};
use tauri::State;
use ts_rs::TS;

use super::arguments::{Checked, NoArguments};
use super::codebases::CodebaseOfProject;
use super::error::CommandError;
use crate::web::Browser;

/// The repository whose pull requests Strander may read for a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PullRequestAccess {
    codebase: CodebaseOfProject,
    /// As the person was shown it, such as `acme/shop`, or null for none any more.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    repository: Option<GitHubRepository>,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PullRequestOfCodebase {
    codebase: CodebaseOfProject,
    number: u32,
}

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

/// A pull request to link a ticket to.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewPullRequestLink {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    /// Of the link.
    #[ts(type = "string")]
    id: Id,
    codebase: CodebaseOfProject,
    number: u32,
}

/// The link of a ticket to a pull request, by its id.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PullRequestLink {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
}

/// The page of GitHub to open: that of a pull request, or with all of them.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PageOfGitHub {
    codebase: CodebaseOfProject,
    #[serde(deserialize_with = "Option::deserialize")]
    number: Option<u32>,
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

impl CodebaseOfProject {
    /// The repository that the person turned this on for.
    async fn on_github(&self, records: &Records) -> Result<GitHubRepository, CommandError> {
        Ok(github::allowed(&self.find(records).await?).await?)
    }
}

/// Where the pull requests of a codebase are, as its Git says it. Nothing is asked over the network.
#[tauri::command]
pub async fn find_pull_requests(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<Option<GitHubPlace>, CommandError> {
    let Checked(args) = args;
    Ok(github::place_of(&args.find(&records).await?).await?)
}

/// Lets Strander read the pull requests of the repository of a codebase, or not any more.
#[tauri::command]
pub async fn allow_pull_requests(
    records: State<'_, Records>,
    args: Checked<PullRequestAccess>,
) -> Result<Codebase, CommandError> {
    let Checked(PullRequestAccess {
        codebase,
        repository,
    }) = args;
    if repository.is_some() {
        // The one that they were shown, and no other.
        let place = github::place_of(&codebase.find(&records).await?).await?;
        if place.and_then(|place| place.repository) != repository {
            return Err(GitHubError::NotAllowed.into());
        }
    }
    let (workspace, project) = (codebase.workspace_id, codebase.project_id);
    Ok(records
        .allow_pull_requests(workspace, project, codebase.id, repository)
        .await?)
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

/// The tickets that are linked to a pull request.
#[tauri::command]
pub async fn list_tickets_of_pull_request(
    records: State<'_, Records>,
    args: Checked<PullRequestOfCodebase>,
) -> Result<Vec<LinkedTicket>, CommandError> {
    let Checked(args) = args;
    let of = args.codebase.review(&records, args.number).await?;
    Ok(records.list_tickets_of_pull_request(of).await?)
}

/// Links a ticket to a pull request of a codebase of its project.
#[tauri::command]
pub async fn link_pull_request(
    records: State<'_, Records>,
    args: Checked<NewPullRequestLink>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    let to = args.codebase.review(&records, args.number).await?;
    Ok(records
        .link_pull_request(args.tracker, args.ticket_id, args.id, to)
        .await?)
}

/// Takes the link of a ticket to a pull request away.
#[tauri::command]
pub async fn unlink_pull_request(
    records: State<'_, Records>,
    args: Checked<PullRequestLink>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .unlink_pull_request(args.tracker, args.ticket_id, args.id)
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

/// Opens a page of GitHub in the person's browser.
#[tauri::command]
pub async fn open_on_github(
    records: State<'_, Records>,
    browser: State<'_, Browser>,
    args: Checked<PageOfGitHub>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    opened(browser.show(&repository, args.number))
}

/// Opens the page where GitHub gives `gh` in the person's browser.
#[tauri::command]
pub async fn open_gh_page(
    browser: State<'_, Browser>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    opened(browser.show_gh())
}

fn opened(is_open: io::Result<bool>) -> Result<(), CommandError> {
    match is_open {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::user(
            "github.no-browser",
            "No app opened the page.",
        )),
        Err(error) => Err(CommandError::internal(error)),
    }
}

/// Lines of a file, and what to say of them.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewReviewComment {
    codebase: CodebaseOfProject,
    number: u32,
    #[ts(type = "string")]
    id: Id,
    spot: ReviewSpot,
    #[ts(type = "string")]
    text: CommentText,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ReviewCommentChange {
    codebase: CodebaseOfProject,
    number: u32,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    #[ts(type = "string")]
    text: CommentText,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ReviewCommentDeletion {
    codebase: CodebaseOfProject,
    number: u32,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ReviewSummary {
    codebase: CodebaseOfProject,
    number: u32,
    revision: u32,
    #[ts(type = "string")]
    summary: Text<20_000>,
}

/// A review to send as it is kept, of the commit that the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ReviewToSend {
    codebase: CodebaseOfProject,
    number: u32,
    #[ts(type = "string")]
    head: CommitId,
    verdict: Verdict,
}

impl CodebaseOfProject {
    /// Where the review of a pull request is kept.
    async fn review(&self, records: &Records, number: u32) -> Result<ReviewAt, CommandError> {
        Ok(ReviewAt {
            workspace: self.workspace_id,
            project: self.project_id,
            codebase: self.id,
            repository: self.on_github(records).await?,
            number,
        })
    }
}

/// What the person wants to say of a pull request and did not send yet.
#[tauri::command]
pub async fn read_review(
    records: State<'_, Records>,
    args: Checked<PullRequestOfCodebase>,
) -> Result<Review, CommandError> {
    let Checked(args) = args;
    let at = args.codebase.review(&records, args.number).await?;
    Ok(records.read_review(at).await?)
}

/// Keeps a comment on some lines until the review is sent.
#[tauri::command]
pub async fn add_review_comment(
    records: State<'_, Records>,
    args: Checked<NewReviewComment>,
) -> Result<Review, CommandError> {
    let Checked(args) = args;
    let at = args.codebase.review(&records, args.number).await?;
    Ok(records
        .add_review_comment(at, args.id, args.spot, args.text)
        .await?)
}

/// Changes a comment that was not sent yet.
#[tauri::command]
pub async fn change_review_comment(
    records: State<'_, Records>,
    args: Checked<ReviewCommentChange>,
) -> Result<Review, CommandError> {
    let Checked(args) = args;
    let at = args.codebase.review(&records, args.number).await?;
    Ok(records
        .change_review_comment(at, args.id, args.revision, args.text)
        .await?)
}

/// Deletes a comment that was not sent yet.
#[tauri::command]
pub async fn delete_review_comment(
    records: State<'_, Records>,
    args: Checked<ReviewCommentDeletion>,
) -> Result<Review, CommandError> {
    let Checked(args) = args;
    let at = args.codebase.review(&records, args.number).await?;
    Ok(records
        .delete_review_comment(at, args.id, args.revision)
        .await?)
}

/// Keeps the summary of a review until it is sent.
#[tauri::command]
pub async fn write_review_summary(
    records: State<'_, Records>,
    args: Checked<ReviewSummary>,
) -> Result<Review, CommandError> {
    let Checked(args) = args;
    let at = args.codebase.review(&records, args.number).await?;
    Ok(records
        .write_summary(at, args.revision, args.summary)
        .await?)
}

/// Sends a review to GitHub, because the person asked for it.
#[tauri::command]
pub async fn send_review(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<ReviewToSend>,
) -> Result<Review, CommandError> {
    let Checked(args) = args;
    let at = args.codebase.review(&records, args.number).await?;
    Ok(github::send(&github, &records, at, &args.head, args.verdict).await?)
}
