use super::item::undo_move;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::content::folder;
use crate::records::database::changes::{Action, Record, read, value};

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let at = undoing.at;
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let (before, after) = (change.before.as_ref(), change.after.as_ref());
    if change.action == Action::Sort {
        let (Some(before), Some(after)) = (before, after) else {
            return Err(RecordError::ChangeStays);
        };
        let (before, after): (Vec<Id>, Vec<Id>) = (read(before.clone())?, read(after.clone())?);
        folder::check(transaction, at, change.id)?;
        return match folder::reorder(transaction, at, change.id, &after, &before)? {
            true => operation.sorted(change.id, &after, &before),
            false => Err(RecordError::ChangedSince),
        };
    }
    let id = undoing.id()?;
    match (change.action, before, after) {
        (Action::Move, ..) => undo_move(undoing),
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            // What was put into it stays, where the folder was.
            folder::delete(transaction, operation, at, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let all = folder::folders(transaction, at)?;
            let now = folder::find(&all, id)?;
            if value(&now.name)? != after["name"] {
                return Err(RecordError::ChangedSince);
            }
            let name = read(before["name"].clone())?;
            let back = folder::rename(transaction, &all, now, name, operation.at)?;
            operation.changed(Record::Folder, id, now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
