use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{Comment, MOST_COMMENTS};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::Record;
use crate::records::database::columns::Moment;
use crate::records::people::{CommentText, who_writes};
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::ticket::store::{touch, whole};
use crate::records::tracker::ticket::{Ticket, store};

/// Every comment, with the app that wrote it.
const COMMENTS: &str =
    "SELECT comments.*, people.app FROM comments JOIN people ON people.id = author_id";

impl Store {
    pub(super) fn add_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = whole(transaction, at.id, ticket)?;
            if before.comments.iter().any(|comment| comment.id == id) {
                return Ok(before);
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM comments WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::CommentNotFound);
            }
            if before.comments.len() >= MOST_COMMENTS {
                return Err(RecordError::TooManyComments);
            }
            let now = OffsetDateTime::now_utc();
            let comment = Comment {
                id,
                revision: 1,
                author_id: who_writes(transaction, now)?,
                author_app: transaction.actor.app().cloned(),
                text,
                created_at: now,
                updated_at: now,
            };
            transaction.execute(
                "INSERT INTO comments (id, ticket_id, revision, author_id, text, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
                params![
                    id,
                    ticket,
                    comment.revision,
                    comment.author_id,
                    comment.text,
                    Moment(now)
                ],
            )?;
            place
                .begin(transaction, now)?
                .created(Record::Comment, id, &comment)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(super) fn change_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = of(transaction, at.id, ticket, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = Comment {
                revision: revision + 1,
                text,
                updated_at: now,
                ..before.clone()
            };
            save(transaction, &after)?;
            place
                .begin(transaction, now)?
                .changed(Record::Comment, id, &before, &after)?;
            touch(transaction, at.id, ticket, now)
        })
    }

    pub(super) fn delete_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
    ) -> Result<Ticket, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            of(transaction, at.id, ticket, id, revision)?;
            remove(transaction, id)?;
            let now = OffsetDateTime::now_utc();
            place
                .begin(transaction, now)?
                .deleted_for_good(Record::Comment, id)?;
            touch(transaction, at.id, ticket, now)
        })
    }
}

/// The comment `id` of that ticket, when it is at `revision`.
fn of(
    transaction: &Transaction<'_>,
    tracker: Id,
    ticket: Id,
    id: Id,
    revision: u32,
) -> Result<Comment, RecordError> {
    store::find(transaction, tracker, ticket)?;
    let (_, comment) = find(transaction, id)?
        .filter(|(of, _)| *of == ticket)
        .ok_or(RecordError::CommentNotFound)?;
    if comment.revision == revision {
        Ok(comment)
    } else {
        Err(RecordError::CommentChanged)
    }
}

/// The comments of a ticket, the oldest first.
pub(in crate::records::tracker::ticket) fn of_ticket(
    transaction: &Transaction<'_>,
    ticket: Id,
) -> rusqlite::Result<Vec<Comment>> {
    transaction
        .prepare_cached(&format!(
            "{COMMENTS} WHERE ticket_id = ?1 ORDER BY comments.number"
        ))?
        .query_map([ticket], comment_of)?
        .collect()
}

fn comment_of(row: &Row<'_>) -> rusqlite::Result<Comment> {
    let Moment(created_at) = row.get("created_at")?;
    let Moment(updated_at) = row.get("updated_at")?;
    Ok(Comment {
        id: row.get("id")?,
        revision: row.get("revision")?,
        author_id: row.get("author_id")?,
        author_app: row.get("app")?,
        text: row.get("text")?,
        created_at,
        updated_at,
    })
}

/// The comment `id` with the ticket that it is of.
pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<(Id, Comment)>> {
    transaction
        .prepare_cached(&format!("{COMMENTS} WHERE comments.id = ?1"))?
        .query_row([id], |row| Ok((row.get("ticket_id")?, comment_of(row)?)))
        .optional()
}

/// Writes what a comment says from now on.
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    comment: &Comment,
) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE comments SET revision = ?2, text = ?3, updated_at = ?4 WHERE id = ?1",
        params![
            comment.id,
            comment.revision,
            comment.text,
            Moment(comment.updated_at)
        ],
    )?;
    Ok(())
}

pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    transaction.execute("DELETE FROM comments WHERE id = ?1", [id])?;
    Ok(())
}

/// Deletes every comment of a ticket. What the changes say of them is forgotten by whoever calls.
pub(in crate::records::tracker::ticket) fn remove_all_of(
    transaction: &Transaction<'_>,
    ticket: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM comments WHERE ticket_id = ?1")?
        .execute([ticket])?;
    Ok(())
}
