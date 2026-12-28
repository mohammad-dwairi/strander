use rusqlite::{Transaction, params};

use crate::foundation::values::Id;
use crate::records::database::columns::Json;

/// Lets what was done to the records `ids` be told in the place where these are now. An operation that did something to
/// another record too stays where it was.
pub(in crate::records) fn follow(
    transaction: &Transaction<'_>,
    ids: &[Id],
    workspace: Id,
    project: Option<Id>,
) -> rusqlite::Result<()> {
    let done: Vec<i64> = transaction
        .prepare(
            "SELECT DISTINCT operation_id FROM changes
             WHERE record_id IN (SELECT value FROM json_each(?1))
             AND NOT EXISTS (SELECT 1 FROM changes other WHERE other.operation_id = changes.operation_id
               AND (other.record_id IS NULL OR other.record_id NOT IN (SELECT value FROM json_each(?1))))",
        )?
        .query_map([Json(ids)], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    for operation in done {
        transaction.execute(
            "UPDATE operations SET workspace_id = ?2 WHERE id = ?1",
            params![operation, workspace],
        )?;
        transaction.execute(
            "UPDATE changes SET project_id = ?2 WHERE operation_id = ?1",
            params![operation, project],
        )?;
    }
    Ok(())
}
