use rusqlite::{OptionalExtension, Transaction};
use serde_json::{Map, Value};

use super::store::{activity, parts_of};
use super::{Activity, ActivityOfPlace, Did};
use crate::records::RecordError;
use crate::records::across::undo::{changed_parts, parts_of_item, parts_of_ticket};
use crate::records::database::changes::{Action, Kept, Record, read};

pub(super) fn told(
    transaction: &Transaction<'_>,
    kept: Kept,
    place: Option<ActivityOfPlace>,
) -> Result<Option<Activity>, RecordError> {
    let (Some(place), Some(did)) = (place, did(transaction, &kept)?) else {
        return Ok(None);
    };
    activity(transaction, kept, place, did).map(Some)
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
            Record::Project
            | Record::Folder
            | Record::Reminder
            | Record::PinnedNote
            | Record::Question,
            Action::Create,
            _,
            Some(_),
        ) => Did::Create,
        (Record::PinnedNote, Action::Change, Some(before), Some(after)) => Did::Change {
            parts: changed_parts(&parts_of(&before["details"]), &parts_of(&after["details"])),
        },
        (Record::Question, Action::Change, Some(before), Some(after)) => {
            if before["decision"] != after["decision"] {
                match after["decision"]["says"]["answer"].as_str() {
                    Some(answer) => Did::Decide {
                        answer: answer.to_owned(),
                    },
                    None => Did::Reopen,
                }
            } else if before["suggestion"] != after["suggestion"] {
                Did::SuggestAnswer
            } else {
                Did::Change {
                    parts: changed_parts(
                        &parts_of(&before["details"]),
                        &parts_of(&after["details"]),
                    ),
                }
            }
        }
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
