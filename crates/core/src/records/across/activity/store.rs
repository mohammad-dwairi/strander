use std::ops::Range;

use rusqlite::{OptionalExtension, Transaction, params};
use serde_json::{Map, Value};
use time::OffsetDateTime;

use super::words::told;
use super::{Activity, ActivityOfPlace, ChangedText, Did, TextStates};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::across::undo::{check_creation, item_details};
use crate::records::database::Store;
use crate::records::database::changes::{
    Action, Kept, Record, SELECT, changes_of, kept_of, read, undone_by, value,
};
use crate::records::database::columns::{Moment, Word};
use crate::records::places::ai_access::OPEN;
use crate::records::tracker::ticket::TicketText;
use crate::records::tracker::{board, sprint};

/// Which changes are told: the first one of each operation about one record alone. Of the person it is what they wrote and not
/// each choice.
const TOLD: &str = "undoes IS NULL
    AND (record IN ('item', 'ticket', 'question') AND action IN ('create', 'change') OR actor <> 'person')
    AND NOT EXISTS (SELECT 1 FROM changes other WHERE other.operation_id = operations.id
      AND other.number <> changes.number
      AND (other.number < changes.number OR other.record_id IS NOT changes.record_id)
      -- A tracker that begins with sprints has a first one, and a sprint that ends moves what is not done.
      AND NOT (changes.record = 'tracker' AND other.record = 'sprint')
      AND NOT (changes.record = 'sprint' AND other.record = 'ticket'))
    -- What an app takes back is told by the change itself, but for what it had created, which is gone. Of several things
    -- that it created at once, as a tracker with its first sprint, the first tells of all.
    OR changes.action = 'delete' AND changes.record NOT IN ('link', 'reference', 'pullrequest', 'pin')
    AND actor <> 'person' AND EXISTS (SELECT 1 FROM changes made
      WHERE made.operation_id = undoes AND made.record = changes.record
      AND made.record_id = changes.record_id AND made.action = 'create'
      AND made.number = (SELECT min(number) FROM changes WHERE operation_id = undoes))";

impl Store {
    pub(super) fn list_activity(
        &self,
        workspace: Id,
        project: Option<Id>,
        during: Option<Range<OffsetDateTime>>,
        most: usize,
    ) -> Result<Vec<Activity>, RecordError> {
        self.read_within(workspace, project, |transaction| {
            let mut kept = transaction.prepare_cached(&format!(
                "{SELECT} WHERE workspace_id = ?1 AND (?2 IS NULL OR project_id = ?2)
                 AND (?3 IS NULL OR at >= ?3 AND at < ?4) AND (NOT ?5 OR {OPEN}) AND ({TOLD})
                 ORDER BY operation_id DESC"
            ))?;
            let (from, until) = during
                .map(|Range { start, end }| (Moment(start), Moment(end)))
                .unzip();
            let mut done = Vec::new();
            for kept in kept.query_map(
                params![workspace, project, from, until, self.is_for_ai()],
                kept_of,
            )? {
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

    pub(super) fn find_activity(&self, id: u32) -> Result<Option<(Id, Activity)>, RecordError> {
        self.read(|transaction| {
            let found = transaction
                .prepare_cached(&format!(
                    "{SELECT} WHERE operation_id = ?1 AND (NOT ?2 OR {OPEN}) AND ({TOLD})"
                ))?
                .query_row(params![id, self.is_for_ai()], |row| {
                    Ok((row.get("workspace_id")?, kept_of(row)?))
                })
                .optional()?;
            let Some((workspace, kept)) = found else {
                return Ok(None);
            };
            Ok(activity_of(transaction, kept)?.map(|activity| (workspace, activity)))
        })
    }

    pub(super) fn read_change(
        &self,
        workspace: Id,
        id: u32,
    ) -> Result<Option<ChangedText>, RecordError> {
        self.read(|transaction| {
            let first = changes_of(transaction, workspace, id)?.swap_remove(0);
            self.check_open(transaction, workspace, first.project)
                .map_err(|_| RecordError::ChangeNotFound)?;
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
        Record::Column => tracker_place(transaction, board::tracker_with(transaction, id)?)?,
        Record::Sprint => tracker_place(transaction, sprint::tracker_of(transaction, id)?)?,
        Record::Criterion => of_part(transaction, "criteria", id)?,
        Record::Comment => of_part(transaction, "comments", id)?,
        Record::ReviewComment => review_place(transaction, id)?,
        Record::Project
        | Record::Folder
        | Record::Reminder
        | Record::PinnedNote
        | Record::Question => named_place(transaction, kept.record, id)?,
        _ => None,
    };
    told(transaction, kept, place)
}

pub(super) fn activity(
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
        // Its project is gone, and with it what was noted of its kind.
        (Record::Item | Record::Ticket, Action::Delete) if kept.after.is_none() => Ok(None),
        (record, Action::Delete) => {
            let kind = kept.after.as_ref().map(|after| after["kind"].clone());
            let what = read(kind.map_or_else(|| value(&record), Ok)?)?;
            Ok(Some(Did::TakeBack { what }))
        }
        _ => Ok(None),
    }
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

/// A project, a folder, a reminder, a pinned note or a question.
fn named_place(
    transaction: &Transaction<'_>,
    record: Record,
    id: Id,
) -> Result<Option<ActivityOfPlace>, RecordError> {
    let sql = match record {
        Record::Project => "SELECT name FROM projects WHERE id = ?1",
        Record::Folder => "SELECT name FROM folders WHERE id = ?1",
        Record::PinnedNote => "SELECT title FROM pinned_notes WHERE id = ?1",
        Record::Question => "SELECT question FROM questions WHERE id = ?1",
        _ => "SELECT text FROM reminders WHERE id = ?1",
    };
    let title: Option<String> = transaction
        .prepare_cached(sql)?
        .query_row([id], |row| row.get(0))
        .optional()?;
    Ok(title.map(|title| match record {
        Record::Project => ActivityOfPlace::Project { id, title },
        Record::Folder => ActivityOfPlace::Folder { id, title },
        Record::PinnedNote => ActivityOfPlace::PinnedNote { id, title },
        Record::Question => ActivityOfPlace::Question { id, title },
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

pub(super) fn parts_of(kept: &Value) -> Map<String, Value> {
    kept.as_object().cloned().unwrap_or_default()
}

fn ticket_text(kept: &Value) -> Result<TicketText, RecordError> {
    read(serde_json::json!({"title": kept["title"], "description": kept["description"]}))
}
