use crate::records::RecordError;
use crate::records::across::deleting;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::across::undo::parts::go_back;
use crate::records::database::changes::{Action, Record, read, value};
use crate::records::tracker::board;

/// Takes back what was done to a tracker itself or to one of its columns.
pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    undoing.check_says_something()?;
    let mut tracker = undoing.tracker(match change.record {
        Record::Column => board::tracker_with(transaction, id)?,
        _ => Some(id),
    })?;
    match (change.record, change.action, &change.before, &change.after) {
        (Record::Tracker, Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            deleting::delete_tracker(transaction, operation, id)
        }
        (Record::Tracker, Action::Change, Some(before), Some(after)) => {
            let now = tracker.clone();
            let mut details = value(&now.details)?;
            go_back(&mut details, &before["details"], &after["details"])?;
            tracker.details = read(details)?;
            tracker.revision += 1;
            tracker.updated_at = operation.at;
            board::save(transaction, &tracker)?;
            operation.changed(Record::Tracker, id, &now, &tracker)
        }
        (Record::Column, Action::Change, Some(before), Some(after)) => {
            let column = (tracker.columns.iter_mut().find(|column| column.id == id))
                .ok_or(RecordError::ColumnNotFound)?;
            let now = column.clone();
            if value(&now.name)? != after["name"] {
                return Err(RecordError::ChangedSince);
            }
            column.name = read(before["name"].clone())?;
            board::save_column(transaction, column)?;
            operation.changed(Record::Column, id, &now, column)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
