use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::database::changes::{Action, read};
use crate::records::home::pin;

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let at = undoing.at;
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    let was = change.before.as_ref().or(change.after.as_ref());
    let page = read(was.ok_or(RecordError::ChangeStays)?["page"].clone())?;
    let what = (pin::column_of(transaction, at, id)?, id);
    let is_pinned = change.action == Action::Delete;
    pin::set(transaction, operation, at, what, page, is_pinned)
}
