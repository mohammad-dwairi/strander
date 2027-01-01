use rusqlite::Transaction;

use super::{item, tracker};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::code::{codebase, linked_folder, review};
use crate::records::content::folder;
use crate::records::database::changes::Operation;
use crate::records::home::pinned_note;
use crate::records::places::project;
use crate::records::question;

/// Deletes a project with all that is in it, and what the changes say of it.
pub(in crate::records::across) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    tracker::remove_all_of(transaction, id)?;
    item::remove_all_of(transaction, id)?;
    folder::remove_all_of(transaction, id)?;
    for codebase in codebase::ids_of(transaction, id)? {
        review::remove_all_of(transaction, codebase)?;
        codebase::remove(transaction, codebase)?;
    }
    linked_folder::remove_all_of(transaction, id)?;
    pinned_note::remove_all_of(transaction, id)?;
    question::remove_all_of(transaction, id)?;
    project::remove(transaction, id)?;
    operation.deleted_project(id)
}
