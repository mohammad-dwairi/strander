//! What was done, read out of the record of changes for the person: who did it, to what, and which parts of it.

use rusqlite::{OptionalExtension, Row, Transaction, params};
use serde_json::{Map, Value};
use time::OffsetDateTime;

use super::Store;
use super::changes::{Action, Record};
use super::columns::{Json, Moment, Word};
use super::projects::{check_workspace, find_project};
use crate::records::{
    Activity, ActivityOfPlace, Actor, ChangedText, Did, ItemDetails, RecordError, TextStates,
    TicketText,
};
use crate::values::Id;

/// One change, with the operation that made it.
pub(super) struct Kept {
    pub(super) operation: u32,
    pub(super) number: i64,
    pub(super) actor: Actor,
    pub(super) at: OffsetDateTime,
    pub(super) project: Option<Id>,
    pub(super) record: Record,
    pub(super) id: Option<Id>,
    pub(super) action: Action,
    pub(super) before: Option<Value>,
    pub(super) after: Option<Value>,
}

const KEPT: &str =
    "SELECT operation_id, number, actor, at, project_id, record, record_id, action, before, after
     FROM changes JOIN operations ON operations.id = operation_id";

impl Store {
    pub(in crate::records) fn list_activity(
        &self,
        workspace: Id,
        project: Option<Id>,
        most: usize,
    ) -> Result<Vec<Activity>, RecordError> {
        self.read(|transaction| {
            check_workspace(transaction, workspace)?;
            if let Some(id) = project {
                find_project(transaction, id)?
                    .filter(|project| project.workspace_id == workspace)
                    .ok_or(RecordError::ProjectNotFound)?;
            }
            // The first change of each operation about one record alone. Of the person it is what they wrote and not each choice.
            let mut kept = transaction.prepare_cached(&format!(
                "{KEPT} WHERE workspace_id = ?1 AND undoes IS NULL AND (?2 IS NULL OR project_id = ?2)
                 AND (record IN ('item', 'ticket') AND action IN ('create', 'change') OR actor <> 'person'
                   AND record IN ('ticket', 'comment', 'criterion', 'link', 'reference'))
                 AND NOT EXISTS (SELECT 1 FROM changes other WHERE other.operation_id = operations.id
                   AND (other.number < changes.number OR other.record_id IS NOT changes.record_id))
                 ORDER BY operation_id DESC"
            ))?;
            let mut done = Vec::new();
            for kept in kept.query_map(params![workspace, project], kept_of)? {
                if let Some(activity) = activity_of(transaction, kept?)? {
                    done.push(activity);
                }
                if done.len() == most {
                    break;
                }
            }
            Ok(done)
        })
    }

    pub(in crate::records) fn read_change(
        &self,
        workspace: Id,
        id: u32,
    ) -> Result<Option<ChangedText>, RecordError> {
        self.read(|transaction| {
            let first = changes_of(transaction, workspace, id)?.swap_remove(0);
            let (Record::Item | Record::Ticket, Action::Change) = (first.record, first.action)
            else {
                return Ok(None);
            };
            let (Some(before), Some(after)) = (first.before, first.after) else {
                return Ok(None);
            };
            let states = if first.record == Record::Item {
                TextStates::Item {
                    before: Box::new(item_details(&before)?),
                    after: Box::new(item_details(&after)?),
                }
            } else {
                TextStates::Ticket {
                    before: Box::new(ticket_text(&before)?),
                    after: Box::new(ticket_text(&after)?),
                }
            };
            Ok(Some(ChangedText {
                app: first.actor.app().cloned(),
                at: first.at,
                states,
            }))
        })
    }
}

fn kept_of(row: &Row<'_>) -> rusqlite::Result<Kept> {
    let Moment(at) = row.get("at")?;
    let json = |name: &str| -> rusqlite::Result<Option<Value>> {
        let json: Option<Json<Value>> = row.get(name)?;
        Ok(json.map(|Json(value)| value))
    };
    Ok(Kept {
        operation: row.get("operation_id")?,
        number: row.get("number")?,
        actor: row.get("actor")?,
        at,
        project: row.get("project_id")?,
        record: row.get("record").map(|Word(record)| record)?,
        id: row.get("record_id")?,
        action: row.get("action").map(|Word(action)| action)?,
        before: json("before")?,
        after: json("after")?,
    })
}

/// All that the operation `id` of the workspace changed, in order. There is at least one.
pub(super) fn changes_of(
    transaction: &Transaction<'_>,
    workspace: Id,
    id: u32,
) -> Result<Vec<Kept>, RecordError> {
    let changes: Vec<_> = transaction
        .prepare_cached(&format!(
            "{KEPT} WHERE operations.id = ?1 AND workspace_id = ?2 ORDER BY number"
        ))?
        .query_map(params![id, workspace], kept_of)?
        .collect::<Result<_, _>>()?;
    if changes.is_empty() {
        return Err(RecordError::ChangeNotFound);
    }
    Ok(changes)
}

/// The operation that took back the one with `id`, when nothing took that one back in turn.
pub(super) fn undone_by(transaction: &Transaction<'_>, id: u32) -> rusqlite::Result<Option<u32>> {
    transaction
        .prepare_cached(
            "SELECT id FROM operations WHERE undoes = ?1
             AND NOT EXISTS (SELECT 1 FROM operations later WHERE later.undoes = operations.id)
             ORDER BY id DESC LIMIT 1",
        )?
        .query_row([id], |row| row.get(0))
        .optional()
}

/// What `kept` did, or nothing when what it was about is gone or nothing of it can be told.
fn activity_of(transaction: &Transaction<'_>, kept: Kept) -> Result<Option<Activity>, RecordError> {
    let Some(id) = kept.id else { return Ok(None) };
    let place = match kept.record {
        Record::Item | Record::Link => item_place(transaction, id)?,
        Record::Ticket | Record::Reference => ticket_place(transaction, id)?,
        Record::Criterion => of_part(transaction, "criteria", id)?,
        Record::Comment => of_part(transaction, "comments", id)?,
        _ => None,
    };
    let (Some(place), Some(did)) = (place, did(transaction, &kept)?) else {
        return Ok(None);
    };
    Ok(Some(Activity {
        id: kept.operation,
        app: kept.actor.app().cloned(),
        project_id: kept.project,
        place,
        did,
        undone_by: undone_by(transaction, kept.operation)?,
        at: kept.at,
    }))
}

fn did(transaction: &Transaction<'_>, kept: &Kept) -> Result<Option<Did>, RecordError> {
    let did = match (kept.record, kept.action, &kept.before, &kept.after) {
        (Record::Link | Record::Reference, Action::Create, ..) => Did::Link,
        (Record::Link | Record::Reference, Action::Delete, ..) => Did::Unlink,
        (Record::Comment, Action::Create, _, Some(_)) => Did::Comment,
        (Record::Criterion, Action::Create, _, Some(_)) => Did::AddCriterion,
        (Record::Criterion, Action::Change, _, Some(after)) => Did::ChangeCriterion {
            text: after["text"].as_str().unwrap_or_default().to_owned(),
            is_done: after["isDone"] == true,
        },
        (Record::Item | Record::Ticket, Action::Create, _, Some(_)) => Did::Create,
        (Record::Ticket, Action::Move, ..) => Did::Reorder,
        (Record::Item, Action::Change, Some(before), Some(after)) => Did::Change {
            parts: changed_parts(&parts_of_item(before), &parts_of_item(after)),
        },
        (Record::Ticket, Action::Change, Some(before), Some(after)) => {
            let parts = changed_parts(&parts_of_ticket(before), &parts_of_ticket(after));
            let column: Option<String> = match parts.iter().any(|part| part == "columnId") {
                true => transaction
                    .prepare_cached("SELECT name FROM tracker_columns WHERE id = ?1")?
                    .query_row([after["columnId"].as_str()], |row| row.get(0))
                    .optional()?,
                false => None,
            };
            match column {
                Some(column) => Did::MoveTo { column },
                None => Did::Change { parts },
            }
        }
        _ => return Ok(None),
    };
    Ok(Some(did))
}

fn item_place(
    transaction: &Transaction<'_>,
    id: Id,
) -> Result<Option<ActivityOfPlace>, RecordError> {
    Ok(transaction
        .prepare_cached("SELECT id, kind, title FROM items WHERE id = ?1")?
        .query_row([id], |row| {
            Ok(ActivityOfPlace::Item {
                id: row.get("id")?,
                kind: row.get("kind").map(|Word(kind)| kind)?,
                title: row.get("title")?,
            })
        })
        .optional()?)
}

fn ticket_place(
    transaction: &Transaction<'_>,
    id: Id,
) -> Result<Option<ActivityOfPlace>, RecordError> {
    Ok(transaction
        .prepare_cached(
            "SELECT tickets.id, tracker_id, kind, title, format('%s-%d', key, ticket_number) AS name
             FROM tickets JOIN trackers ON trackers.id = tracker_id WHERE tickets.id = ?1",
        )?
        .query_row([id], |row| {
            Ok(ActivityOfPlace::Ticket {
                id: row.get("id")?,
                tracker_id: row.get("tracker_id")?,
                kind: row.get("kind").map(|Word(kind)| kind)?,
                title: row.get("title")?,
                name: row.get("name")?,
            })
        })
        .optional()?)
}

/// The ticket that has the criterion or the comment `id`.
fn of_part(
    transaction: &Transaction<'_>,
    table: &str,
    id: Id,
) -> Result<Option<ActivityOfPlace>, RecordError> {
    let ticket = transaction
        .prepare_cached(&format!("SELECT ticket_id FROM {table} WHERE id = ?1"))?
        .query_row([id], |row| row.get(0))
        .optional()?;
    match ticket {
        Some(ticket) => ticket_place(transaction, ticket),
        None => Ok(None),
    }
}

/// What an item says, part by part: its title and the sections of its kind. Each part can change and go back by itself.
pub(super) fn parts_of_item(kept: &Value) -> Map<String, Value> {
    let mut parts = Map::new();
    let details = &kept["details"];
    parts.insert("title".into(), details["title"].clone());
    if let Some(sections) = details["content"].as_object() {
        parts.extend((sections.clone().into_iter()).filter(|(name, _)| name != "kind"));
    }
    parts
}

/// The same for a ticket: all that a person can say of one, but its place.
pub(super) fn parts_of_ticket(kept: &Value) -> Map<String, Value> {
    const PARTS: [&str; 10] = [
        "title",
        "description",
        "kind",
        "parentId",
        "columnId",
        "sprintId",
        "priority",
        "labels",
        "points",
        "due",
    ];
    (PARTS.into_iter())
        .map(|name| (name.to_owned(), kept[name].clone()))
        .collect()
}

/// The names of the parts that say something else after a change.
pub(super) fn changed_parts(
    before: &Map<String, Value>,
    after: &Map<String, Value>,
) -> Vec<String> {
    (after.iter())
        .filter(|(name, value)| before.get(*name).unwrap_or(&Value::Null) != *value)
        .map(|(name, _)| name.clone())
        .collect()
}

pub(super) fn item_details(kept: &Value) -> Result<ItemDetails, RecordError> {
    read(kept["details"].clone())
}

fn ticket_text(kept: &Value) -> Result<TicketText, RecordError> {
    read(serde_json::json!({"title": kept["title"], "description": kept["description"]}))
}

/// Reads what was kept of a record. The error never says what stands there.
pub(super) fn read<T: serde::de::DeserializeOwned>(kept: Value) -> Result<T, RecordError> {
    serde_json::from_value(kept)
        .map_err(|_| RecordError::Damaged("a change that was kept does not parse".into()))
}
