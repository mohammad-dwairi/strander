//! What the person wants to say of each pull request, until it is sent.

use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::Store;
use super::changes::{Operation, Record};
use super::columns::{Moment, Word};
use super::tickets::who_writes;
use crate::records::{
    CommentText, MOST_REVIEW_COMMENTS, RecordError, Review, ReviewAt, ReviewComment, ReviewSpot,
};
use crate::values::{Id, Text};

impl Store {
    pub(in crate::records) fn read_review(&self, at: &ReviewAt) -> Result<Review, RecordError> {
        self.read_place(at.workspace, Some(at.project), |transaction, _| {
            check_codebase(transaction, at.project, at.codebase)?;
            whole(transaction, at)
        })
    }

    pub(in crate::records) fn write_summary(
        &self,
        at: &ReviewAt,
        revision: u32,
        summary: Text<20_000>,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            check_codebase(transaction, at.project, at.codebase)?;
            let before = whole(transaction, at)?;
            if before.revision != revision {
                return Err(RecordError::ReviewChanged);
            }
            if before.summary == summary {
                return Ok(before);
            }
            let now = OffsetDateTime::now_utc();
            let operation = place.begin(transaction, now)?;
            let id = review(transaction, &operation, at)?;
            transaction.execute(
                "UPDATE reviews SET revision = ?2, summary = ?3, updated_at = ?4 WHERE id = ?1",
                params![id, revision + 1, summary, Moment(now)],
            )?;
            operation.changed(Record::Review, id, &before.summary, &summary)?;
            whole(transaction, at)
        })
    }

    pub(in crate::records) fn add_review_comment(
        &self,
        at: &ReviewAt,
        id: Id,
        spot: ReviewSpot,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            check_codebase(transaction, at.project, at.codebase)?;
            let before = whole(transaction, at)?;
            if before.comments.iter().any(|comment| comment.id == id) {
                return Ok(before);
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM review_comments WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::ReviewCommentNotFound);
            }
            if before.comments.len() >= MOST_REVIEW_COMMENTS {
                return Err(RecordError::TooManyReviewComments);
            }
            let now = OffsetDateTime::now_utc();
            let comment = ReviewComment {
                id,
                revision: 1,
                spot,
                author_app: transaction.actor.app().cloned(),
                text,
                created_at: now,
                updated_at: now,
            };
            let operation = place.begin(transaction, now)?;
            let review = review(transaction, &operation, at)?;
            let ReviewSpot {
                commit,
                path,
                side,
                from,
                to,
            } = &comment.spot;
            transaction.execute(
                "INSERT INTO review_comments
                   (id, review_id, author_id, revision, commit_hash, path, side, first_line, last_line, text, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?11)",
                params![
                    id,
                    review,
                    who_writes(transaction, now)?,
                    comment.revision,
                    commit,
                    path,
                    Word(side),
                    from,
                    to,
                    comment.text,
                    Moment(now)
                ],
            )?;
            operation.created(Record::ReviewComment, id, &comment)?;
            whole(transaction, at)
        })
    }

    pub(in crate::records) fn change_review_comment(
        &self,
        at: &ReviewAt,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            check_codebase(transaction, at.project, at.codebase)?;
            let before = comment_at(transaction, at, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = ReviewComment {
                revision: revision + 1,
                text,
                updated_at: now,
                ..before.clone()
            };
            transaction.execute(
                "UPDATE review_comments SET revision = ?2, text = ?3, updated_at = ?4 WHERE id = ?1",
                params![id, after.revision, after.text, Moment(now)],
            )?;
            (place.begin(transaction, now)?).changed(
                Record::ReviewComment,
                id,
                &before,
                &after,
            )?;
            whole(transaction, at)
        })
    }

    pub(in crate::records) fn delete_review_comment(
        &self,
        at: &ReviewAt,
        id: Id,
        revision: u32,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            check_codebase(transaction, at.project, at.codebase)?;
            comment_at(transaction, at, id, revision)?;
            let operation = place.begin(transaction, OffsetDateTime::now_utc())?;
            delete_comment(transaction, &operation, id)?;
            whole(transaction, at)
        })
    }

    /// Forgets the comments `sent`, and with `is_whole` the summary too: they are on GitHub now.
    pub(in crate::records) fn review_sent(
        &self,
        at: &ReviewAt,
        sent: &[Id],
        is_whole: bool,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            check_codebase(transaction, at.project, at.codebase)?;
            let Some(review) = find(transaction, at)? else {
                return whole(transaction, at);
            };
            let operation = place.begin(transaction, OffsetDateTime::now_utc())?;
            for id in sent {
                delete_comment(transaction, &operation, *id)?;
            }
            let left = whole(transaction, at)?;
            if is_whole && left.comments.is_empty() {
                transaction.execute("DELETE FROM reviews WHERE id = ?1", [review])?;
                operation.deleted_for_good(Record::Review, review)?;
            } else if is_whole {
                transaction.execute(
                    "UPDATE reviews SET revision = revision + 1, summary = '' WHERE id = ?1",
                    [review],
                )?;
                operation.deleted_for_good(Record::Review, review)?;
            }
            whole(transaction, at)
        })
    }
}

/// Deletes the reviews of a codebase that is taken out of its project, for good.
pub(super) fn delete_all_of(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    codebase: Id,
) -> Result<(), RecordError> {
    let ids = |statement: &str| -> rusqlite::Result<Vec<Id>> {
        transaction
            .prepare(statement)?
            .query_map([codebase], |row| row.get(0))?
            .collect()
    };
    for comment in ids("SELECT review_comments.id FROM review_comments
         JOIN reviews ON reviews.id = review_id WHERE codebase_id = ?1")?
    {
        delete_comment(transaction, operation, comment)?;
    }
    for review in ids("SELECT id FROM reviews WHERE codebase_id = ?1")? {
        transaction.execute("DELETE FROM reviews WHERE id = ?1", [review])?;
        operation.deleted_for_good(Record::Review, review)?;
    }
    Ok(())
}

pub(super) fn delete_comment(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    transaction.execute("DELETE FROM review_comments WHERE id = ?1", [id])?;
    operation.deleted_for_good(Record::ReviewComment, id)
}

pub(super) fn check_codebase(
    transaction: &Transaction<'_>,
    project: Id,
    codebase: Id,
) -> Result<(), RecordError> {
    let is_there = transaction
        .prepare_cached("SELECT 1 FROM codebases WHERE project_id = ?1 AND id = ?2")?
        .exists([project, codebase])?;
    is_there.then_some(()).ok_or(RecordError::CodebaseNotFound)
}

fn find(transaction: &Transaction<'_>, at: &ReviewAt) -> rusqlite::Result<Option<Id>> {
    transaction
        .prepare_cached(
            "SELECT id FROM reviews WHERE codebase_id = ?1 AND repository = ?2 AND pull_request = ?3",
        )?
        .query_row(params![at.codebase, at.repository, at.number], |row| {
            row.get(0)
        })
        .optional()
}

/// The id of the review, which the first thing that is written makes.
fn review(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    at: &ReviewAt,
) -> Result<Id, RecordError> {
    if let Some(id) = find(transaction, at)? {
        return Ok(id);
    }
    let id = Id::new();
    transaction.execute(
        "INSERT INTO reviews (id, codebase_id, repository, pull_request, revision, summary, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, 1, '', ?5, ?5)",
        params![
            id,
            at.codebase,
            at.repository,
            at.number,
            Moment(operation.at)
        ],
    )?;
    Ok(id)
}

fn whole(transaction: &Transaction<'_>, at: &ReviewAt) -> Result<Review, RecordError> {
    let Some(id) = find(transaction, at)? else {
        return Ok(Review::default());
    };
    let (revision, summary) = transaction
        .prepare_cached("SELECT revision, summary FROM reviews WHERE id = ?1")?
        .query_row([id], |row| Ok((row.get(0)?, row.get(1)?)))?;
    let mut comments = transaction.prepare_cached(
        "SELECT review_comments.*, app FROM review_comments JOIN people ON people.id = author_id
             WHERE review_id = ?1 ORDER BY review_comments.number",
    )?;
    let comments = comments.query_map([id], comment_of)?;
    Ok(Review {
        revision,
        summary,
        comments: comments.collect::<Result<_, _>>()?,
    })
}

fn comment_at(
    transaction: &Transaction<'_>,
    at: &ReviewAt,
    id: Id,
    revision: u32,
) -> Result<ReviewComment, RecordError> {
    let comment = (whole(transaction, at)?.comments.into_iter())
        .find(|comment| comment.id == id)
        .ok_or(RecordError::ReviewCommentNotFound)?;
    if comment.revision == revision {
        Ok(comment)
    } else {
        Err(RecordError::ReviewCommentChanged)
    }
}

fn comment_of(row: &Row<'_>) -> rusqlite::Result<ReviewComment> {
    let Moment(created_at) = row.get("created_at")?;
    let Moment(updated_at) = row.get("updated_at")?;
    let Word(side) = row.get("side")?;
    Ok(ReviewComment {
        id: row.get("id")?,
        revision: row.get("revision")?,
        spot: ReviewSpot {
            commit: row.get("commit_hash")?,
            path: row.get("path")?,
            side,
            from: row.get("first_line")?,
            to: row.get("last_line")?,
        },
        author_app: row.get("app")?,
        text: row.get("text")?,
        created_at,
        updated_at,
    })
}
