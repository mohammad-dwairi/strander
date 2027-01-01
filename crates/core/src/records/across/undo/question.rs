use serde_json::Value;

use super::Undoing;
use super::check::check_creation;
use super::parts::{go_back, go_back_in};
use crate::records::RecordError;
use crate::records::database::changes::{Action, read, value};
use crate::records::question;

pub(super) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    let now = question::find(transaction, undoing.at, id)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            question::delete(transaction, operation, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let mut back = value(&now)?;
            // What was decided meanwhile was decided on what stood there.
            if back["decision"] != after["decision"] {
                return Err(RecordError::ChangedSince);
            }
            let details: &mut Value = &mut back["details"];
            go_back(details, &before["details"], &after["details"])?;
            for part in ["suggestion", "decision", "earlier"] {
                go_back_in(&mut back, before, after, part)?;
            }
            question::put_back(transaction, operation, now, read(back)?)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
