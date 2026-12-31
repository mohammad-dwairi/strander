use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{MOST_REVIEW_COMMENTS, Review, ReviewAt, ReviewComment, ReviewSpot};
use crate::foundation::values::{Id, Text};
use crate::records::RecordError;
use crate::records::code::codebase;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::{Moment, Word};
use crate::records::database::{Store, is_taken};
use crate::records::people::{CommentText, who_writes};

/// Every comment, with the app that drafted it.
const COMMENTS: &str =
    "SELECT review_comments.*, app FROM review_comments JOIN people ON people.id = author_id";

impl Store {
    pub(super) fn read_review(&self, at: &ReviewAt) -> Result<Review, RecordError> {
        self.read_place(at.workspace, Some(at.project), |transaction, _| {
            codebase::check(transaction, at.project, at.codebase)?;
            whole(transaction, at)
        })
    }

    pub(super) fn write_summary(
        &self,
        at: &ReviewAt,
        revision: u32,
        summary: Text<20_000>,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            codebase::check(transaction, at.project, at.codebase)?;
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

    pub(super) fn add_review_comment(
        &self,
        at: &ReviewAt,
        id: Id,
        spot: ReviewSpot,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            codebase::check(transaction, at.project, at.codebase)?;
            let before = whole(transaction, at)?;
            if before.comments.iter().any(|comment| comment.id == id) {
                return Ok(before);
            }
            if is_taken(transaction, "review_comments", id)? {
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

    pub(super) fn change_review_comment(
        &self,
        at: &ReviewAt,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            codebase::check(transaction, at.project, at.codebase)?;
            let before = comment_at(transaction, at, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = ReviewComment {
                revision: revision + 1,
                text,
                updated_at: now,
                ..before.clone()
            };
            say(transaction, id, after.revision, &after.text, now)?;
            (place.begin(transaction, now)?).changed(Record::ReviewComment, id, &before, &after)?;
            whole(transaction, at)
        })
    }

    pub(super) fn delete_review_comment(
        &self,
        at: &ReviewAt,
        id: Id,
        revision: u32,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            codebase::check(transaction, at.project, at.codebase)?;
            comment_at(transaction, at, id, revision)?;
            let operation = place.begin(transaction, OffsetDateTime::now_utc())?;
            delete_comment(transaction, &operation, id)?;
            whole(transaction, at)
        })
    }

    /// Forgets the comments `sent` and the summary, each when it still is at the revision that is on GitHub now.
    pub(super) fn review_sent(
        &self,
        at: &ReviewAt,
        sent: &[(Id, u32)],
        summary: Option<u32>,
    ) -> Result<Review, RecordError> {
        self.write_place(at.workspace, Some(at.project), |transaction, place| {
            codebase::check(transaction, at.project, at.codebase)?;
            let Some(review) = find(transaction, at)? else {
                return whole(transaction, at);
            };
            let operation = place.begin(transaction, OffsetDateTime::now_utc())?;
            for comment in whole(transaction, at)?.comments {
                if sent.contains(&(comment.id, comment.revision)) {
                    delete_comment(transaction, &operation, comment.id)?;
                }
            }
            let left = whole(transaction, at)?;
            let is_summary_sent = summary == Some(left.revision);
            if is_summary_sent && left.comments.is_empty() {
                transaction.execute("DELETE FROM reviews WHERE id = ?1", [review])?;
                operation.deleted_for_good(Record::Review, review)?;
            } else if is_summary_sent {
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
pub(in crate::records) fn delete_all_of(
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

pub(in crate::records) fn delete_comment(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    transaction.execute("DELETE FROM review_comments WHERE id = ?1", [id])?;
    operation.deleted_for_good(Record::ReviewComment, id)
}

/// Writes what a comment says from now on.
pub(in crate::records) fn say(
    transaction: &Transaction<'_>,
    id: Id,
    revision: u32,
    text: &CommentText,
    now: OffsetDateTime,
) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE review_comments SET revision = ?2, text = ?3, updated_at = ?4 WHERE id = ?1",
        params![id, revision, text, Moment(now)],
    )?;
    Ok(())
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
    let mut comments = transaction.prepare_cached(&format!(
        "{COMMENTS} WHERE review_id = ?1 ORDER BY review_comments.number"
    ))?;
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

/// Deletes the reviews of a codebase whose project is deleted. What the changes say of them goes with those of the project.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    codebase: Id,
) -> rusqlite::Result<()> {
    for statement in [
        "DELETE FROM review_comments WHERE review_id IN (SELECT id FROM reviews WHERE codebase_id = ?1)",
        "DELETE FROM reviews WHERE codebase_id = ?1",
    ] {
        transaction.execute(statement, [codebase])?;
    }
    Ok(())
}

/// The comment `id` of any review.
pub(in crate::records) fn find_comment(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<ReviewComment>> {
    transaction
        .prepare_cached(&format!("{COMMENTS} WHERE review_comments.id = ?1"))?
        .query_row([id], comment_of)
        .optional()
}
