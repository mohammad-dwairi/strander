use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::{check_creation, check_says};
use crate::records::database::changes::{Action, Record, read};
use crate::records::tracker::ticket::comment;

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    undoing.check_says_something()?;
    let (ticket, mut comment) = comment::find(transaction, id)?.ok_or(RecordError::ChangedSince)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            comment::remove(transaction, id)?;
            operation.deleted_for_good(Record::Comment, id)?;
        }
        (Action::Change, Some(before), Some(after)) => {
            check_says(&comment, after, &["text"])?;
            comment.revision += 1;
            comment.text = read(before["text"].clone())?;
            comment.updated_at = operation.at;
            comment::save(transaction, &comment)?;
            operation.changed(Record::Comment, id, after, before)?;
        }
        _ => return Err(RecordError::ChangeStays),
    }
    undoing.touch(ticket)
}
