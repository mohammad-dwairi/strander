//! What the person says about words of a document. An app reads and answers it, and only the person closes it.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{CommentText, DocumentComment, Records, Words};
use tauri::State;
use ts_rs::TS;

use super::versions::OneDocument;
use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// A comment about words of a document, or about all of it.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewDocumentComment {
    document: OneDocument,
    #[ts(type = "string")]
    id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    words: Option<Words>,
    #[ts(type = "string")]
    text: CommentText,
}

/// A comment of a document.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneDocumentComment {
    document: OneDocument,
    #[ts(type = "string")]
    id: Id,
}

/// What the person answers in a comment.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewCommentAnswer {
    comment: OneDocumentComment,
    #[ts(type = "string")]
    text: CommentText,
}

/// Whether a comment is closed from now on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CommentClosing {
    comment: OneDocumentComment,
    is_closed: bool,
}

/// What was said about a document, the first comment first.
#[tauri::command]
pub async fn list_document_comments(
    records: State<'_, Records>,
    args: Checked<OneDocument>,
) -> Result<Vec<DocumentComment>, CommandError> {
    let Checked(args) = args;
    Ok(records.list_document_comments(args.into()).await?)
}

#[tauri::command]
pub async fn comment_on_document(
    records: State<'_, Records>,
    args: Checked<NewDocumentComment>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .comment_on_document(args.document.into(), args.id, args.words, args.text)
        .await?)
}

#[tauri::command]
pub async fn answer_document_comment(
    records: State<'_, Records>,
    args: Checked<NewCommentAnswer>,
) -> Result<(), CommandError> {
    let Checked(NewCommentAnswer { comment, text }) = args;
    Ok(records
        .answer_document_comment(comment.document.into(), comment.id, Some(text), None)
        .await?)
}

/// Closes a comment, or opens it again.
#[tauri::command]
pub async fn close_document_comment(
    records: State<'_, Records>,
    args: Checked<CommentClosing>,
) -> Result<(), CommandError> {
    let Checked(CommentClosing { comment, is_closed }) = args;
    Ok(records
        .close_document_comment(comment.document.into(), comment.id, is_closed)
        .await?)
}

#[tauri::command]
pub async fn delete_document_comment(
    records: State<'_, Records>,
    args: Checked<OneDocumentComment>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_document_comment(args.document.into(), args.id)
        .await?)
}

/// Notes that the person looked at what was answered in a document.
#[tauri::command]
pub async fn note_answers_seen(
    records: State<'_, Records>,
    args: Checked<OneDocument>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records.note_answers_seen(args.into()).await?)
}
