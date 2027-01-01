//! What the person says about words of a document, and what an app answers. Only the person closes a comment.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::{Id, Text};
use strander_core::records::{AnswerChange, DocumentComment, Records};

use super::versions::{document, last_number};
use crate::actions::done::{Done, moment};
use crate::actions::given;
use crate::actions::places::{self, ItemAt, of_item};
use crate::actions::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadComments {
    /// The id of the document.
    pub(in crate::actions) id: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct AnswerComment {
    /// The id of the document.
    pub(in crate::actions) id: String,
    /// Its id.
    pub(in crate::actions) comment: String,
    /// Markdown.
    pub(in crate::actions) text: String,
}

/// What was changed in a document for one comment.
pub(super) struct Answer {
    pub(super) comment: Id,
    pub(super) was: String,
    pub(super) is: String,
}

pub(in crate::actions) async fn read(
    records: &Records,
    takes: ReadComments,
) -> Result<Done, Refusal> {
    let at = places::item(records, &takes.id).await?;
    let before = records.list_document_comments(document(at)).await?;
    let is_first = (before.iter()).any(|one| !one.is_closed && one.read_at.is_none());
    let comments = records.read_document_comments(document(at)).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    let (closed, open): (Vec<_>, Vec<_>) = comments.iter().partition(|one| one.is_closed);
    let open: Vec<_> = open.into_iter().map(describe).collect();
    let value = json!({
        "id": at.id,
        "title": item.details.title,
        "revision": item.revision,
        "open": open,
        "closed": closed.len(),
    });
    // The person sees that it was read, so whoever shows the comments reads them again.
    Ok(if is_first {
        Done::at(value, of_item(at.workspace, &item))
    } else {
        Done::read(value)
    })
}

pub(in crate::actions) async fn answer(
    records: &Records,
    takes: AnswerComment,
) -> Result<Done, Refusal> {
    let at = places::item(records, &takes.id).await?;
    let comment = open(records, at, &takes.comment).await?;
    let text = given::comment(&takes.text)?;
    (records.answer_document_comment(document(at), comment, Some(text), None)).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    Ok(Done::at(
        json!({ "id": at.id, "comment": comment }),
        of_item(at.workspace, &item),
    ))
}

/// The open comment of a document that `text` names.
pub(super) async fn open(records: &Records, at: ItemAt, text: &str) -> Result<Id, Refusal> {
    let id = places::id("comment", text)?;
    let comments = records.list_document_comments(document(at)).await?;
    match comments.iter().find(|comment| comment.id == id) {
        Some(comment) if !comment.is_closed => Ok(id),
        Some(_) => Err(Refusal::new(
            "The person closed this comment, so there is nothing left to do for it.",
        )),
        None => Err(Refusal::new(
            "The document has no such comment. read_comments has them.",
        )),
    }
}

/// Says in the comments what was changed for them. The text is saved by then, so a comment that somebody closed meanwhile
/// goes without.
pub(super) async fn note(records: &Records, at: ItemAt, answers: Vec<Answer>) {
    let Some(version) = last_number(records, at).await else {
        return;
    };
    for Answer { comment, was, is } in answers {
        let (Ok(was), Ok(is)) = (Text::parse(&was), Text::parse(&is)) else {
            continue;
        };
        let change = AnswerChange { version, was, is };
        let _ = records
            .answer_document_comment(document(at), comment, None, Some(change))
            .await;
    }
}

/// How many comments of a document are open.
pub(super) async fn count_open(records: &Records, at: ItemAt) -> Result<usize, Refusal> {
    let comments = records.list_document_comments(document(at)).await?;
    Ok(comments.iter().filter(|comment| !comment.is_closed).count())
}

fn describe(comment: &DocumentComment) -> Value {
    let answers = comment.answers.iter().map(|answer| {
        json!({
            "by": answer.app,
            "text": answer.text,
            "changed": answer.change.as_ref().map(|change| json!({ "find": change.was, "with": change.is })),
            "at": moment(answer.at),
        })
    });
    json!({
        "id": comment.id,
        "about": comment.words.as_ref().map(|words| json!({
            "words": words.said,
            "before": words.before,
            "after": words.after,
        })),
        "text": comment.text,
        "version": comment.version,
        "at": moment(comment.at),
        "answers": answers.collect::<Vec<_>>(),
    })
}
