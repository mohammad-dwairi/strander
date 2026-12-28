use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::{check_creation, check_says};
use crate::records::code::review;
use crate::records::database::changes::{Action, Record, read};

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            review::delete_comment(transaction, operation, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let now = review::find_comment(transaction, id)?.ok_or(RecordError::ChangedSince)?;
            check_says(&now, after, &["text", "revision"])?;
            let text = read(before["text"].clone())?;
            review::say(transaction, id, now.revision + 1, &text, operation.at)?;
            operation.changed(Record::ReviewComment, id, after, before)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
