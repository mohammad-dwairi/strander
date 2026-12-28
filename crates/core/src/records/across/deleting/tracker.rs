use rusqlite::Transaction;

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::changes::{Operation, Record};
use crate::records::home::pin;
use crate::records::tracker::{board, sprint, ticket};

/// Deletes a tracker with all that is in it, and what the changes say of these.
pub(in crate::records::across) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    for ticket in ticket::ids_of(transaction, id)? {
        ticket::forget(transaction, operation, ticket)?;
    }
    for sprint in sprint::of_tracker(transaction, id)? {
        operation.deleted_for_good(Record::Sprint, sprint.id)?;
    }
    for column in board::columns_of(transaction, id)? {
        operation.deleted_for_good(Record::Column, column.id)?;
    }
    remove(transaction, id)?;
    operation.deleted_for_good(Record::Tracker, id)
}

/// The same for every tracker of a project, whose changes are forgotten with it.
pub(super) fn remove_all_of(transaction: &Transaction<'_>, project: Id) -> rusqlite::Result<()> {
    for id in board::ids_of(transaction, project)? {
        remove(transaction, id)?;
    }
    Ok(())
}

fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    ticket::remove_all_of(transaction, id)?;
    for sprint in sprint::of_tracker(transaction, id)? {
        sprint::remove(transaction, sprint.id)?;
    }
    pin::remove_all_of(transaction, id)?;
    board::remove(transaction, id)
}
