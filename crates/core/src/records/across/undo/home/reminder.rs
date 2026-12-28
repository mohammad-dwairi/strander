use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::database::changes::{Action, Record, read};
use crate::records::home::reminder;
use crate::records::home::reminder::Reminder;

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    let (_, now) = reminder::find(transaction, id)?
        .filter(|(owner, _)| *owner == undoing.at.workspace)
        .ok_or(RecordError::ReminderNotFound)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            reminder::delete(transaction, id, operation)
        }
        (Action::Change, Some(before), Some(after)) => {
            let (before, after): (Reminder, Reminder) =
                (read(before.clone())?, read(after.clone())?);
            if now.details != after.details || now.done_at != after.done_at {
                return Err(RecordError::ChangedSince);
            }
            let back = Reminder {
                revision: now.revision + 1,
                updated_at: operation.at,
                ..before
            };
            reminder::save(transaction, &back)?;
            operation.changed(Record::Reminder, id, &now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
