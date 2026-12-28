use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::across::undo::parts::go_back;
use crate::records::database::changes::{Action, read, value};
use crate::records::home::announcement;

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let at = undoing.at;
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    let now = announcement::find(transaction, at, id)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            announcement::delete(transaction, operation, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let mut details = value(&now.details)?;
            go_back(&mut details, &before["details"], &after["details"])?;
            announcement::save(transaction, operation, now, read(details)?)?;
            Ok(())
        }
        _ => Err(RecordError::ChangeStays),
    }
}
