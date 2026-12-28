//! Takes back what was done around the items: to projects, folders, reminders and announcements, and to the order of what is in a folder.

use rusqlite::Transaction;
use serde_json::Value;

use super::super::activity::{Kept, read};
use super::super::changes::{Action, Operation, Record, value};
use super::super::items::Place;
use super::super::{announcements, folders, projects, reminders};
use super::check_creation;
use crate::records::{Project, RecordError, Reminder};
use crate::values::Id;

pub(super) fn undo_project(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    change: &Kept,
    id: Id,
) -> Result<(), RecordError> {
    let now = projects::find_project(transaction, id)?.ok_or(RecordError::ProjectNotFound)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            projects::delete(transaction, operation, id)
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
            projects::save(transaction, &back)?;
            operation.changed(Record::Project, id, &now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}

pub(super) fn undo_reminder(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    workspace: Id,
    change: &Kept,
    id: Id,
) -> Result<(), RecordError> {
    let (_, now) = reminders::find(transaction, id)?
        .filter(|(owner, _)| *owner == workspace)
        .ok_or(RecordError::ReminderNotFound)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            reminders::delete(transaction, id, operation)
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
            reminders::save(transaction, &back)?;
            operation.changed(Record::Reminder, id, &now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}

pub(super) fn undo_announcement(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    at: Place,
    change: &Kept,
    id: Id,
) -> Result<(), RecordError> {
    let now = announcements::find(transaction, at, id)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            announcements::delete(transaction, operation, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let mut details = value(&now.details)?;
            go_back(&mut details, &before["details"], &after["details"])?;
            announcements::save(transaction, operation, now, read(details)?)?;
            Ok(())
        }
        _ => Err(RecordError::ChangeStays),
    }
}

/// Takes back what was done to a folder, or where an item or a folder was moved to. A move goes back from wherever it stands in
/// the folder that it was moved into, because an order is no text that could be lost.
pub(super) fn undo_folder(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    at: Place,
    change: &Kept,
) -> Result<(), RecordError> {
    let (before, after) = (change.before.as_ref(), change.after.as_ref());
    if change.action == Action::Sort {
        let (Some(before), Some(after)) = (before, after) else {
            return Err(RecordError::ChangeStays);
        };
        let (before, after): (Vec<Id>, Vec<Id>) = (read(before.clone())?, read(after.clone())?);
        folders::check_folder(transaction, at, change.id)?;
        return match folders::reorder(transaction, at, change.id, &after, &before)? {
            true => operation.sorted(change.id, &after, &before),
            false => Err(RecordError::ChangedSince),
        };
    }
    let id = change.id.ok_or(RecordError::ChangeStays)?;
    match (change.action, before, after) {
        (Action::Move, Some(before), Some(_)) if before.get("workspaceId").is_some() => {
            Err(RecordError::ChangeStays)
        }
        (Action::Move, Some(before), Some(after)) => {
            let was = folders::spot(transaction, at, id)?;
            if was.folder_id != read(after["folderId"].clone())? {
                return Err(RecordError::ChangedSince);
            }
            let (folder, next) = (
                read(before["folderId"].clone())?,
                read(before["beforeId"].clone())?,
            );
            match change.record {
                Record::Item => folders::put_item(transaction, at, id, folder, next)?,
                _ => folders::put_folder(transaction, at, id, folder, next)?,
            }
            let is = folders::spot(transaction, at, id)?;
            operation.moved(change.record, id, was, is)
        }
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            // What was put into it stays, where the folder was.
            folders::delete(transaction, operation, at, id)
        }
        (Action::Change, Some(before), Some(after)) => {
            let all = folders::folders(transaction, at)?;
            let now = folders::find(&all, id)?;
            if value(&now.name)? != after["name"] {
                return Err(RecordError::ChangedSince);
            }
            let name = read(before["name"].clone())?;
            let back = folders::rename(transaction, &all, now, name, operation.at)?;
            operation.changed(Record::Folder, id, now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}

/// Puts each part of `now` that the change gave another value back, when it still has that value.
pub(super) fn go_back(now: &mut Value, before: &Value, after: &Value) -> Result<(), RecordError> {
    let parts: Vec<_> = (after.as_object().into_iter())
        .flat_map(|parts| parts.keys().cloned())
        .collect();
    for part in parts {
        go_back_in(now, before, after, &part)?;
    }
    Ok(())
}

fn go_back_in(
    now: &mut Value,
    before: &Value,
    after: &Value,
    part: &str,
) -> Result<(), RecordError> {
    if before[part] != after[part] {
        if now[part] != after[part] {
            return Err(RecordError::ChangedSince);
        }
        now[part] = before[part].clone();
    }
    Ok(())
}
