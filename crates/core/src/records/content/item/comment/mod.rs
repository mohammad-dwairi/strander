//! What the person says about words of a document, and what was answered. An app answers and the person alone closes a comment,
//! so that none is settled before they saw what became of it. A comment keeps the words that it is about, and not where
//! they are: the text goes on, and whoever shows it looks for them.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Text};
use crate::records::database::changes::AppName;
use crate::records::people::CommentText;
pub(super) use store::remove_all_of;

/// The most comments a document has, and the most answers that one comment has.
pub const MOST_DOCUMENT_COMMENTS: usize = 500;

/// The words that a comment is about, as they are read and without the signs of Markdown.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Words {
    #[ts(type = "string")]
    pub said: Text<2_000>,
    /// What stood before and after them, which tells them from the same words elsewhere.
    #[ts(type = "string")]
    pub before: Text<200>,
    #[ts(type = "string")]
    pub after: Text<200>,
}

/// What the person said about words of a document.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DocumentComment {
    #[ts(type = "string")]
    pub id: Id,
    /// Nothing for one about the whole document.
    pub words: Option<Words>,
    #[ts(type = "string")]
    pub text: CommentText,
    /// The last version of the document when it was written, or nothing when it had none.
    pub version: Option<u32>,
    pub is_closed: bool,
    /// The first app that read it, and when.
    #[ts(type = "string | null")]
    pub read_by: Option<AppName>,
    #[serde(with = "time::serde::rfc3339::option")]
    #[ts(type = "string | null")]
    pub read_at: Option<OffsetDateTime>,
    /// Whether an app answered and the person did not look yet.
    pub is_new: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
    /// What was answered, the first answer first.
    pub answers: Vec<CommentAnswer>,
}

/// What somebody answered to a comment.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommentAnswer {
    /// The app that answered, or nothing for the person.
    #[ts(type = "string | null")]
    pub app: Option<AppName>,
    /// What it says, or nothing when an app only changed the document for it.
    #[ts(type = "string | null")]
    pub text: Option<CommentText>,
    pub change: Option<AnswerChange>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
}

/// What an app changed in the document for a comment.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AnswerChange {
    /// The version that it is in.
    pub version: u32,
    /// The Markdown that was there, and what is there instead.
    #[ts(type = "string")]
    pub was: Text<50_000>,
    #[ts(type = "string")]
    pub is: Text<50_000>,
}
