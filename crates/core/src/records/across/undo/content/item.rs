use serde_json::Value;

use crate::records::RecordError;
use crate::records::across::deleting;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::across::undo::parts::{changed_parts, item_details, parts_of_item};
use crate::records::content::{folder, item, order};
use crate::records::database::changes::{Action, Record, read, value};

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let at = undoing.at;
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            let kind = item::kind_of(transaction, at, id)?;
            check_creation(transaction, change)?;
            deleting::delete_item(transaction, operation, id)?;
            operation.took_back(Record::Item, id, &kind)
        }
        (Action::Move, ..) => undo_move(undoing),
        (Action::Change, Some(before), Some(after)) => {
            let item = item::find(transaction, at, id)?.ok_or(RecordError::ItemNotFound)?;
            let mut said = value(&item)?;
            let (now, was) = (parts_of_item(&said), parts_of_item(before));
            let after = parts_of_item(after);
            for part in changed_parts(&was, &after) {
                if now[&part] != after[&part] {
                    return Err(RecordError::ChangedSince);
                }
                let before = was.get(&part).cloned().unwrap_or(Value::Null);
                match part.as_str() {
                    "title" => said["details"]["title"] = before,
                    section => said["details"]["content"][section] = before,
                }
            }
            item::save(transaction, operation, item, item_details(&said)?)?;
            Ok(())
        }
        _ => Err(RecordError::ChangeStays),
    }
}

/// Puts an item or a folder back to where it was. It goes back from wherever it stands in the folder that it was moved into,
/// because an order is no text that could be lost.
pub(super) fn undo_move(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, at, change) = (undoing.transaction, undoing.at, undoing.change);
    let id = undoing.id()?;
    let (Some(before), Some(after)) = (&change.before, &change.after) else {
        return Err(RecordError::ChangeStays);
    };
    // It came from another place, where the links that it lost are not known any more.
    if before.get("workspaceId").is_some() {
        return Err(RecordError::ChangeStays);
    }
    let was = order::spot(transaction, at, id)?;
    if was.folder_id != read(after["folderId"].clone())? {
        return Err(RecordError::ChangedSince);
    }
    let (folder, next) = (
        read(before["folderId"].clone())?,
        read(before["beforeId"].clone())?,
    );
    match change.record {
        Record::Item => item::put_item(transaction, at, id, folder, next)?,
        _ => folder::put_folder(transaction, at, id, folder, next)?,
    }
    let is = order::spot(transaction, at, id)?;
    undoing.operation.moved(change.record, id, was, is)
}
