use rusqlite::{Transaction, params};
use time::OffsetDateTime;

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::columns::Moment;

/// Everybody has a workspace called Personal from now on, which is theirs alone, and what is always theirs alone is in it: the
/// scratches and the reminders of every workspace. Everything else stays where it was.
pub(in crate::records::database::update) fn know_personal(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
    transaction.execute_batch(
        "ALTER TABLE workspaces ADD COLUMN is_personal INTEGER NOT NULL DEFAULT 0;
         CREATE UNIQUE INDEX workspaces_personal ON workspaces (is_personal) WHERE is_personal = 1;",
    )?;
    begin_personal(transaction)
}

/// Makes Personal and moves the scratches and the reminders into it, one workspace after another, each in its order. It is a
/// part of a step, and a new database does it too, with what the files of an older Strander had. A later step that changes one
/// of these tables leaves this as it is and gives new databases a copy that fits them.
pub(in crate::records::database) fn begin_personal(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
    let (id, now) = (Id::new(), Moment(OffsetDateTime::now_utc()));
    transaction.execute(
        "INSERT INTO workspaces (id, revision, name, created_at, updated_at, saved_at, is_personal)
         VALUES (?1, 1, 'Personal', ?2, ?2, (SELECT max(updated_at) FROM (
           SELECT updated_at FROM items WHERE kind = 'scratch' UNION ALL SELECT updated_at FROM reminders)), 1)",
        params![id, now],
    )?;
    // What was done to these alone goes with them, so that it is told where they are.
    transaction.execute(
        "UPDATE operations SET workspace_id = ?1
         WHERE id IN (SELECT operation_id FROM changes)
         AND NOT EXISTS (SELECT 1 FROM changes WHERE operation_id = operations.id
           AND (record_id IS NULL OR record_id NOT IN (
             SELECT id FROM items WHERE kind = 'scratch' UNION ALL SELECT id FROM reminders)))",
        [id],
    )?;
    transaction.execute(
        "UPDATE items SET workspace_id = ?1, place = ordered.place
         FROM (SELECT items.id, row_number() OVER (ORDER BY workspaces.number, place, items.number) AS place
           FROM items JOIN workspaces ON workspaces.id = workspace_id WHERE kind = 'scratch') AS ordered
         WHERE items.id = ordered.id",
        [id],
    )?;
    transaction.execute("UPDATE reminders SET workspace_id = ?1", [id])?;
    // A link is within one place, so a scratch keeps those to other scratches.
    transaction.execute_batch(
        "DELETE FROM links WHERE (SELECT workspace_id FROM items WHERE id = one)
           <> (SELECT workspace_id FROM items WHERE id = other)",
    )?;
    Ok(())
}
