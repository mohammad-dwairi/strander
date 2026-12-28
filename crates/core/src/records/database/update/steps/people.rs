use rusqlite::Transaction;

use crate::records::RecordError;

/// An app can write in Strander from now on, and what one did can be undone. All that is there is the person's.
pub(in crate::records::database::update) fn know_apps(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
    transaction.execute_batch(
        "ALTER TABLE people ADD COLUMN app TEXT;
         ALTER TABLE operations ADD COLUMN undoes INTEGER;
         CREATE INDEX operations_by_undone ON operations (undoes);",
    )?;
    Ok(())
}
