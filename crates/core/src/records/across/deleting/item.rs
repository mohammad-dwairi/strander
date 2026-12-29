use rusqlite::Transaction;

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::content::{item, link, link_preview};
use crate::records::database::changes::{Operation, Record};
use crate::records::home::pin;
use crate::records::tracker::ticket;

/// Deletes an item with its links, its pins and the previews in it, and what the changes say of it.
pub(in crate::records::across) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    remove(transaction, id)?;
    operation.deleted_for_good(Record::Item, id)
}

/// The same for every item of a project, whose changes are forgotten with it.
pub(super) fn remove_all_of(transaction: &Transaction<'_>, project: Id) -> rusqlite::Result<()> {
    for id in item::ids_of(transaction, project)? {
        remove(transaction, id)?;
    }
    Ok(())
}

fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    link::remove_all_of(transaction, id)?;
    ticket::link::remove_all_to(transaction, id)?;
    pin::remove_all_of(transaction, id)?;
    link_preview::remove_all_of(transaction, id)?;
    item::remove(transaction, id)
}
