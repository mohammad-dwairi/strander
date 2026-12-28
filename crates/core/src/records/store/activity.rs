//! What was done, read out of the record of changes for the person: who did it, to what, and which parts of it.

use rusqlite::{OptionalExtension, Row, Transaction, params};
use serde_json::{Map, Value};
use time::OffsetDateTime;

use super::Store;
use super::changes::{Action, Record, value};
use super::columns::{Json, Moment, Word};
use super::projects::{check_workspace, find_project};
use super::undo::check_creation;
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
                "{KEPT} WHERE workspace_id = ?1 AND (?2 IS NULL OR project_id = ?2) AND (undoes IS NULL
                 AND (record IN ('item', 'ticket') AND action IN ('create', 'change') OR actor <> 'person')
                 AND NOT EXISTS (SELECT 1 FROM changes other WHERE other.operation_id = operations.id
                   AND other.number <> changes.number
                   AND (other.number < changes.number OR other.record_id IS NOT changes.record_id)
                   -- A tracker that begins with sprints has a first one, and a sprint that ends moves what is not done.
                   AND NOT (changes.record = 'tracker' AND other.record = 'sprint')
                   AND NOT (changes.record = 'sprint' AND other.record = 'ticket'))
                 -- What an app takes back is told by the change itself, but for what it had created, which is gone.
                 OR changes.action = 'delete' AND changes.record NOT IN ('link', 'reference', 'pullrequest', 'pin')
                 AND actor <> 'person' AND EXISTS (SELECT 1 FROM changes made
                   WHERE made.operation_id = undoes AND made.record = changes.record
                   AND made.record_id = changes.record_id AND made.action = 'create'))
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
fn activity_of(
    transaction: &Transaction<'_>,
    mut kept: Kept,
) -> Result<Option<Activity>, RecordError> {
    if let Some(did) = taken_back(&kept)? {
        if kept.record == Record::Project {
            kept.project = None;
        }
        let place = match kept.project {
            Some(project) => named_place(transaction, Record::Project, project)?,
            None => Some(ActivityOfPlace::Workspace),
        };
        return place
            .map(|place| activity(transaction, kept, place, did))
            .transpose();
    }
    let Some(id) = kept.id else {
        // Only the top level, whose order can change, has no id.
        let place = match kept.project {
            Some(project) => named_place(transaction, Record::Project, project)?,
            None => Some(ActivityOfPlace::Workspace),
        };
        return told(transaction, kept, place);
    };
    let place = match kept.record {
        Record::Item | Record::Link => item_place(transaction, id)?,
        Record::Pin => match item_place(transaction, id)? {
            Some(place) => Some(place),
            None => tracker_place(transaction, Some(id))?,
        },
        Record::Ticket | Record::Reference | Record::PullRequest => ticket_place(transaction, id)?,
        Record::Tracker => tracker_place(transaction, Some(id))?,
        Record::Column => tracker_place(
            transaction,
            tracker_with(transaction, "tracker_columns", id)?,
        )?,
        Record::Sprint => tracker_place(transaction, tracker_with(transaction, "sprints", id)?)?,
        Record::Criterion => of_part(transaction, "criteria", id)?,
        Record::Comment => of_part(transaction, "comments", id)?,
        Record::ReviewComment => review_place(transaction, id)?,
        Record::Project | Record::Folder | Record::Reminder | Record::Announcement => {
            named_place(transaction, kept.record, id)?
        }
        _ => None,
    };
    told(transaction, kept, place)
}

fn told(
    transaction: &Transaction<'_>,
    kept: Kept,
    place: Option<ActivityOfPlace>,
) -> Result<Option<Activity>, RecordError> {
    let (Some(place), Some(did)) = (place, did(transaction, &kept)?) else {
        return Ok(None);
    };
    activity(transaction, kept, place, did).map(Some)
}

fn activity(
    transaction: &Transaction<'_>,
    kept: Kept,
    place: ActivityOfPlace,
    did: Did,
) -> Result<Activity, RecordError> {
    let undone_by = undone_by(transaction, kept.operation)?;
    let is_kept = kept.actor.app().is_some()
        && kept.action == Action::Create
        && !matches!(
            kept.record,
            Record::Link | Record::Reference | Record::PullRequest | Record::Pin
        )
        && undone_by.is_none()
        && check_creation(transaction, &kept) == Err(RecordError::ChangedSince);
    Ok(Activity {
        id: kept.operation,
        app: kept.actor.app().cloned(),
        project_id: kept.project,
        place,
        did,
        undone_by,
        is_kept,
        at: kept.at,
    })
}

/// That something is gone which its own app had created: of all deletions the list has these alone.
fn taken_back(kept: &Kept) -> Result<Option<Did>, RecordError> {
    match (kept.record, kept.action) {
        (Record::Link | Record::Reference | Record::PullRequest | Record::Pin, _) => Ok(None),
        (record, Action::Delete) => {
            let kind = kept.after.as_ref().map(|after| after["kind"].clone());
            let what = read(kind.map_or_else(|| value(&record), Ok)?)?;
            Ok(Some(Did::TakeBack { what }))
        }
        _ => Ok(None),
    }
}

fn did(transaction: &Transaction<'_>, kept: &Kept) -> Result<Option<Did>, RecordError> {
    let did = match (kept.record, kept.action, &kept.before, &kept.after) {
        (Record::Link | Record::Reference | Record::PullRequest, Action::Create, ..) => Did::Link,
        (Record::Link | Record::Reference | Record::PullRequest, Action::Delete, ..) => Did::Unlink,
        (Record::Pin, Action::Create, _, Some(pin)) => Did::Pin {
            page: read(pin["page"].clone())?,
        },
        (Record::Pin, Action::Delete, Some(pin), _) => Did::Unpin {
            page: read(pin["page"].clone())?,
        },
        (Record::Comment | Record::ReviewComment, Action::Create, _, Some(_)) => Did::Comment,
        (Record::Criterion, Action::Create, _, Some(_)) => Did::AddCriterion,
        (Record::Comment | Record::ReviewComment, Action::Change, _, Some(_)) => Did::ChangeComment,
        (Record::Criterion, Action::Change, Some(before), Some(after)) => {
            let text = after["text"].as_str().unwrap_or_default().to_owned();
            match before["text"] == after["text"] {
                true => Did::ChangeCriterion {
                    text,
                    is_done: after["isDone"] == true,
                },
                false => Did::RewordCriterion { text },
            }
        }
        (
            Record::Project | Record::Folder | Record::Reminder | Record::Announcement,
            Action::Create,
            _,
            Some(_),
        ) => Did::Create,
        (Record::Announcement, Action::Change, Some(before), Some(after)) => Did::Change {
            parts: changed_parts(&parts_of(&before["details"]), &parts_of(&after["details"])),
        },
        (Record::Folder, Action::Sort, ..) => Did::Sort,
        (Record::Folder, Action::Change, ..) => Did::Change {
            parts: vec!["title".to_owned()],
        },
        (Record::Item | Record::Folder, Action::Move, Some(before), Some(after)) => {
            if before["folderId"] == after["folderId"] {
                Did::Reorder
            } else {
                Did::MoveInto {
                    folder: transaction
                        .prepare_cached("SELECT name FROM folders WHERE id = ?1")?
                        .query_row([after["folderId"].as_str()], |row| row.get(0))
                        .optional()?,
                }
            }
        }
        (Record::Project, Action::Change, Some(before), Some(after)) => {
            let parts = |kept: &Value| {
                Map::from_iter([
                    ("title".to_owned(), kept["details"]["name"].clone()),
                    (
                        "description".to_owned(),
                        kept["details"]["description"].clone(),
                    ),
                    ("colour".to_owned(), kept["colour"].clone()),
                ])
            };
            Did::Change {
                parts: changed_parts(&parts(before), &parts(after)),
            }
        }
        (Record::Reminder, Action::Change, Some(before), Some(after)) => {
            match before["doneAt"].is_null() == after["doneAt"].is_null() {
                true => Did::Change {
                    parts: changed_parts(
                        &parts_of(&before["details"]),
                        &parts_of(&after["details"]),
                    ),
                },
                false => Did::Finish {
                    is_done: !after["doneAt"].is_null(),
                },
            }
        }
        (Record::Item | Record::Ticket | Record::Tracker, Action::Create, _, Some(_)) => {
            Did::Create
        }
        (Record::Tracker, Action::Change, Some(before), Some(after)) => {
            let uses = |kept: &Value| kept["details"]["usesSprints"] == true;
            match uses(before) == uses(after) {
                true => Did::Change {
                    parts: vec!["title".to_owned()],
                },
                false => Did::UseSprints { is_on: uses(after) },
            }
        }
        (Record::Column, Action::Change, _, Some(after)) => Did::RenameColumn {
            name: after["name"].as_str().unwrap_or_default().to_owned(),
        },
        (Record::Sprint, Action::Create, _, Some(after)) => Did::CreateSprint {
            sprint: read(after["number"].clone())?,
        },
        (Record::Sprint, Action::Change, Some(before), Some(after)) => {
            let sprint = read(after["number"].clone())?;
            match before["state"] == after["state"] {
                true => Did::ChangeSprint { sprint },
                false if after["state"] == "finished" => Did::FinishSprint { sprint },
                false => Did::StartSprint { sprint },
            }
        }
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

/// The pull request that a comment of a review is about.
fn review_place(
    transaction: &Transaction<'_>,
    comment: Id,
) -> Result<Option<ActivityOfPlace>, RecordError> {
    Ok(transaction
        .prepare_cached(
            "SELECT codebase_id, pull_request, format('%s #%d', repository, pull_request) AS title
             FROM review_comments JOIN reviews ON reviews.id = review_id WHERE review_comments.id = ?1",
        )?
        .query_row([comment], |row| {
            Ok(ActivityOfPlace::PullRequest {
                codebase_id: row.get("codebase_id")?,
                number: row.get("pull_request")?,
                title: row.get("title")?,
            })
        })
        .optional()?)
}

/// A project, a folder, a reminder or an announcement.
fn named_place(
    transaction: &Transaction<'_>,
    record: Record,
    id: Id,
) -> Result<Option<ActivityOfPlace>, RecordError> {
    let sql = match record {
        Record::Project => "SELECT name FROM projects WHERE id = ?1",
        Record::Folder => "SELECT name FROM folders WHERE id = ?1",
        Record::Announcement => "SELECT title FROM announcements WHERE id = ?1",
        _ => "SELECT text FROM reminders WHERE id = ?1",
    };
    let title: Option<String> = transaction
        .prepare_cached(sql)?
        .query_row([id], |row| row.get(0))
        .optional()?;
    Ok(title.map(|title| match record {
        Record::Project => ActivityOfPlace::Project { id, title },
        Record::Folder => ActivityOfPlace::Folder { id, title },
        Record::Announcement => ActivityOfPlace::Announcement { id, title },
        _ => ActivityOfPlace::Reminder { id, title },
    }))
}

fn tracker_place(
    transaction: &Transaction<'_>,
    id: Option<Id>,
) -> Result<Option<ActivityOfPlace>, RecordError> {
    Ok(transaction
        .prepare_cached("SELECT id, name FROM trackers WHERE id = ?1")?
        .query_row([id], |row| {
            Ok(ActivityOfPlace::Tracker {
                id: row.get("id")?,
                title: row.get("name")?,
            })
        })
        .optional()?)
}

/// The tracker that has the column or the sprint `id`.
pub(super) fn tracker_with(
    transaction: &Transaction<'_>,
    table: &str,
    id: Id,
) -> rusqlite::Result<Option<Id>> {
    transaction
        .prepare_cached(&format!("SELECT tracker_id FROM {table} WHERE id = ?1"))?
        .query_row([id], |row| row.get(0))
        .optional()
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

fn parts_of(kept: &Value) -> Map<String, Value> {
    kept.as_object().cloned().unwrap_or_default()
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
