use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::database::changes::{Action, Record, read, value};
use crate::records::tracker::sprint;
use crate::records::tracker::sprint::{Sprint, SprintState};

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    undoing.check_says_something()?;
    let tracker = undoing.tracker(sprint::tracker_of(transaction, id)?)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            sprint::remove(transaction, id)?;
            operation.deleted_for_good(Record::Sprint, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let now = sprint::find(transaction, tracker.id, id)?;
            if value(&now.details)? != after["details"] || value(&now.state)? != after["state"] {
                return Err(RecordError::ChangedSince);
            }
            let back = Sprint {
                revision: now.revision + 1,
                details: read(before["details"].clone())?,
                state: read(before["state"].clone())?,
                result: read(before["result"].clone())?,
                ..now.clone()
            };
            let is_running =
                |sprint: &Sprint| sprint.id != id && sprint.state == SprintState::Running;
            if back.state == SprintState::Running
                && (sprint::of_tracker(transaction, tracker.id)?.iter()).any(is_running)
            {
                return Err(RecordError::SprintRunning);
            }
            sprint::save(transaction, &back)?;
            operation.changed(Record::Sprint, id, &now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
