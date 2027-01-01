use std::collections::HashMap;

use rusqlite::{Row, Transaction, params};
use time::OffsetDateTime;

use super::{AnswerChange, CommentAnswer, DocumentComment, MOST_DOCUMENT_COMMENTS, Words};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::content::item::version::check_document;
use crate::records::content::item::{DocumentAt, version};
use crate::records::database::columns::{Json, Moment};
use crate::records::database::{Store, Writing, is_taken};
use crate::records::people::{CommentText, who_writes};
use crate::records::places::place::Place;

impl Store {
    pub(super) fn list_document_comments(
        &self,
        at: DocumentAt,
    ) -> Result<Vec<DocumentComment>, RecordError> {
        self.read_place(at.workspace, at.project, |transaction, place| {
            check_document(transaction, place, at.id)?;
            Ok(of_document(transaction, at.id)?)
        })
    }

    pub(super) fn read_document_comments(
        &self,
        at: DocumentAt,
    ) -> Result<Vec<DocumentComment>, RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            check_document(transaction, place, at.id)?;
            if let Some(app) = transaction.actor.app() {
                transaction.execute(
                    "UPDATE document_comments SET read_by = ?2, read_at = ?3
                     WHERE item_id = ?1 AND NOT is_closed AND read_at IS NULL",
                    params![at.id, app, Moment(OffsetDateTime::now_utc())],
                )?;
            }
            Ok(of_document(transaction, at.id)?)
        })
    }

    pub(super) fn comment_on_document(
        &self,
        at: DocumentAt,
        id: Id,
        words: Option<Words>,
        text: CommentText,
    ) -> Result<(), RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            check_document(transaction, place, at.id)?;
            let count: usize = transaction.query_row(
                "SELECT count(*) FROM document_comments WHERE item_id = ?1",
                [at.id],
                |row| row.get(0),
            )?;
            if count >= MOST_DOCUMENT_COMMENTS {
                return Err(RecordError::TooManyDocumentComments);
            }
            if is_taken(transaction, "document_comments", id)? {
                return Err(RecordError::CommentNotFound);
            }
            let now = OffsetDateTime::now_utc();
            transaction.execute(
                "INSERT INTO document_comments (id, item_id, words, text, version, is_closed, is_new, at, person_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, 0, 0, ?6, ?6)",
                params![
                    id,
                    at.id,
                    words.map(Json),
                    text,
                    version::last_number(transaction, at.id)?,
                    Moment(now)
                ],
            )?;
            Ok(())
        })
    }

    pub(super) fn answer_document_comment(
        &self,
        at: DocumentAt,
        id: Id,
        text: Option<CommentText>,
        change: Option<AnswerChange>,
    ) -> Result<(), RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            let comment = find(transaction, place, at, id)?;
            let is_person = transaction.actor.app().is_none();
            if comment.is_closed && !is_person {
                return Err(RecordError::CommentClosed);
            }
            if comment.answers.len() >= MOST_DOCUMENT_COMMENTS {
                return Err(RecordError::TooManyDocumentComments);
            }
            let now = OffsetDateTime::now_utc();
            transaction.execute(
                "INSERT INTO comment_answers (comment_id, author_id, text, change, at) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![id, who_writes(transaction, now)?, text, change.map(Json), Moment(now)],
            )?;
            if is_person {
                // An app has to read it again.
                wrote(transaction, id, now)?;
                transaction.execute(
                    "UPDATE document_comments SET is_closed = 0, read_by = NULL, read_at = NULL WHERE id = ?1",
                    [id],
                )?;
            } else {
                transaction.execute("UPDATE document_comments SET is_new = 1 WHERE id = ?1", [id])?;
            }
            Ok(())
        })
    }

    pub(super) fn close_document_comment(
        &self,
        at: DocumentAt,
        id: Id,
        is_closed: bool,
    ) -> Result<(), RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            find(transaction, place, at, id)?;
            transaction.execute(
                "UPDATE document_comments SET is_closed = ?2, is_new = 0 WHERE id = ?1",
                params![id, is_closed],
            )?;
            Ok(wrote(transaction, id, OffsetDateTime::now_utc())?)
        })
    }

    pub(super) fn delete_document_comment(
        &self,
        at: DocumentAt,
        id: Id,
    ) -> Result<(), RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            find(transaction, place, at, id)?;
            transaction.execute("DELETE FROM comment_answers WHERE comment_id = ?1", [id])?;
            transaction.execute("DELETE FROM document_comments WHERE id = ?1", [id])?;
            Ok(())
        })
    }

    pub(super) fn note_answers_seen(&self, at: DocumentAt) -> Result<(), RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            check_document(transaction, place, at.id)?;
            transaction.execute(
                "UPDATE document_comments SET is_new = 0 WHERE item_id = ?1",
                [at.id],
            )?;
            Ok(())
        })
    }
}

/// Notes that the person wrote in a comment, after which what an app changes is another version.
fn wrote(transaction: &Writing<'_>, id: Id, now: OffsetDateTime) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE document_comments SET person_at = ?2 WHERE id = ?1",
        params![id, Moment(now)],
    )?;
    Ok(())
}

fn find(
    transaction: &Transaction<'_>,
    place: Place,
    at: DocumentAt,
    id: Id,
) -> Result<DocumentComment, RecordError> {
    check_document(transaction, place, at.id)?;
    of_document(transaction, at.id)?
        .into_iter()
        .find(|comment| comment.id == id)
        .ok_or(RecordError::CommentNotFound)
}

/// The comments of a document with their answers, the first one first.
fn of_document(transaction: &Transaction<'_>, item: Id) -> rusqlite::Result<Vec<DocumentComment>> {
    let mut answers: HashMap<Id, Vec<CommentAnswer>> = HashMap::new();
    let mut read = transaction.prepare_cached(
        "SELECT comment_id, app, comment_answers.text, change, comment_answers.at FROM comment_answers
           JOIN people ON people.id = author_id JOIN document_comments ON document_comments.id = comment_id
         WHERE item_id = ?1 ORDER BY comment_answers.number",
    )?;
    for answer in read.query_map([item], |row| Ok((row.get(0)?, answer_of(row)?)))? {
        let (comment, answer) = answer?;
        answers.entry(comment).or_default().push(answer);
    }
    transaction
        .prepare_cached("SELECT * FROM document_comments WHERE item_id = ?1 ORDER BY number")?
        .query_map([item], |row| {
            let answers = answers.remove(&row.get("id")?).unwrap_or_default();
            comment_of(row, answers)
        })?
        .collect()
}

fn answer_of(row: &Row<'_>) -> rusqlite::Result<CommentAnswer> {
    let change: Option<Json<AnswerChange>> = row.get("change")?;
    let Moment(at) = row.get("at")?;
    Ok(CommentAnswer {
        app: row.get("app")?,
        text: row.get("text")?,
        change: change.map(|Json(change)| change),
        at,
    })
}

fn comment_of(row: &Row<'_>, answers: Vec<CommentAnswer>) -> rusqlite::Result<DocumentComment> {
    let words: Option<Json<Words>> = row.get("words")?;
    let read_at: Option<Moment> = row.get("read_at")?;
    let Moment(at) = row.get("at")?;
    Ok(DocumentComment {
        id: row.get("id")?,
        words: words.map(|Json(words)| words),
        text: row.get("text")?,
        version: row.get("version")?,
        is_closed: row.get("is_closed")?,
        read_by: row.get("read_by")?,
        read_at: read_at.map(|Moment(at)| at),
        is_new: row.get("is_new")?,
        at,
        answers,
    })
}

/// Deletes every comment of an item that is deleted.
pub(in crate::records::content::item) fn remove_all_of(
    transaction: &Transaction<'_>,
    item: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached(
            "DELETE FROM comment_answers WHERE comment_id IN (SELECT id FROM document_comments WHERE item_id = ?1)",
        )?
        .execute([item])?;
    transaction
        .prepare_cached("DELETE FROM document_comments WHERE item_id = ?1")?
        .execute([item])?;
    Ok(())
}
