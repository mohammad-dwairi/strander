//! The review of a pull request, which stays here until the person sends it, their answers to comments, and the files that
//! they viewed.

use serde::Deserialize;
use strander_core::code::github::{self, GitHub, Verdict, ViewedFile};
use strander_core::foundation::values::{CommitId, Id, Text, Way};
use strander_core::records::{CommentText, Records, Review, ReviewSpot};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::code::{CodebaseOfProject, PullRequestOfCodebase};
use crate::commands::error::CommandError;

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

/// An answer to a comment below some lines of a pull request.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct AnswerToSend {
    codebase: CodebaseOfProject,
    number: u32,
    /// The one that it answers, as GitHub counts them.
    #[ts(type = "number")]
    comment: u64,
    #[ts(type = "string")]
    text: CommentText,
}

/// A file of a pull request that the person is done with, or not any more.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ViewedMark {
    codebase: CodebaseOfProject,
    number: u32,
    #[ts(type = "string")]
    path: Way,
    is_viewed: bool,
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

/// Sends an answer to a comment to GitHub, because the person asked for it.
#[tauri::command]
pub async fn send_answer(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<AnswerToSend>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    Ok(github::answer(&github, &repository, args.number, args.comment, &args.text).await?)
}

/// The files of a pull request that the person marked as viewed, as GitHub keeps them.
#[tauri::command]
pub async fn list_viewed_files(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<PullRequestOfCodebase>,
) -> Result<Vec<ViewedFile>, CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    Ok(github.viewed_files(&repository, args.number).await?)
}

/// Marks a file as viewed on GitHub, or takes the mark away, because the person ticked its box.
#[tauri::command]
pub async fn mark_file_viewed(
    records: State<'_, Records>,
    github: State<'_, GitHub>,
    args: Checked<ViewedMark>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    Ok(github::mark_viewed(
        &github,
        &repository,
        args.number,
        &args.path,
        args.is_viewed,
    )
    .await?)
}
