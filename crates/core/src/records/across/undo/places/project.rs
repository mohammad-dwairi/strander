use crate::records::RecordError;
use crate::records::across::deleting;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::across::undo::parts::{go_back, go_back_in};
use crate::records::database::changes::{Action, Record, read, value};
use crate::records::places::project;
use crate::records::places::project::Project;

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    let now = project::find(transaction, id)?.ok_or(RecordError::ProjectNotFound)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            deleting::delete_project(transaction, operation, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let mut said = value(&now)?;
            go_back(&mut said["details"], &before["details"], &after["details"])?;
            go_back_in(&mut said, before, after, "colour")?;
            let back = Project {
                revision: now.revision + 1,
                colour: read(said["colour"].take())?,
                details: read(said["details"].take())?,
                updated_at: operation.at,
                ..now.clone()
            };
            project::save(transaction, &back)?;
            operation.changed(Record::Project, id, &now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
