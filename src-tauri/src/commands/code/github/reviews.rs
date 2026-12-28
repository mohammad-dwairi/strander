//! The review of a pull request, which stays here until the person sends it.

use serde::Deserialize;
use strander_core::git::CommitId;
use strander_core::github::{self, GitHub, Verdict};
use strander_core::records::{CommentText, Records, Review, ReviewSpot};
use strander_core::values::{Id, Text};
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
