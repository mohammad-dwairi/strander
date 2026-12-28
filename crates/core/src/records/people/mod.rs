//! Who writes: the person who uses this Mac, or an app that they let write here. And what they say in a comment.

mod comment_text;

use rusqlite::{OptionalExtension, params};
use time::OffsetDateTime;

use super::database::Writing;
use super::database::columns::Moment;
use crate::foundation::values::Id;
pub use comment_text::CommentText;

/// The person who uses this Mac, or the app that they let write here.
pub(super) fn who_writes(transaction: &Writing<'_>, now: OffsetDateTime) -> rusqlite::Result<Id> {
    let app = transaction.actor.app();
    let known = transaction
        .prepare_cached("SELECT id FROM people WHERE app IS ?1 ORDER BY number LIMIT 1")?
        .query_row([app], |row| row.get(0))
        .optional()?;
    if let Some(id) = known {
        return Ok(id);
    }
    let id = Id::new();
    transaction.execute(
        "INSERT INTO people (id, app, created_at) VALUES (?1, ?2, ?3)",
        params![id, app, Moment(now)],
    )?;
    Ok(id)
}
