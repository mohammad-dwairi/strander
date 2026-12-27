//! Takes back what one operation did. Only the parts that it changed go back, and only while they still are as it left them, so
//! that nothing which was written since is ever lost.

mod around;

use rusqlite::{OptionalExtension, Transaction, params};
use serde_json::{Value, json};

use super::activity::{
    Kept, changed_parts, changes_of, item_details, parts_of_item, parts_of_ticket, read,
    tracker_with, undone_by,
};
use super::changes::{Action, Operation, Record, value};
use super::columns::Moment;
use super::items::{self, Place};
use super::tickets::{self, said_of};
use super::{Store, Writing, pins, reviews, trackers};
use crate::records::{
    LinkedPullRequest, RecordError, Sprint, SprintState, TicketProperty, TicketSpot, Tracker,
    TrackerAt,
};
use crate::values::Id;

impl Store {
    pub(in crate::records) fn undo_change(
        &self,
        workspace: Id,
        id: u32,
    ) -> Result<(), RecordError> {
        self.write(|transaction| {
            let changes = changes_of(transaction, workspace, id)?;
            if undone_by(transaction, id)?.is_some() {
                return Err(RecordError::ChangeUndone);
            }
            let at = Place::find(transaction, workspace, changes[0].project)
                .map_err(|_| RecordError::ChangeNotFound)?;
            let mut operation = at.begin(transaction, time::OffsetDateTime::now_utc())?;
            operation.undoes(id.into())?;
            // With sprints a tracker got its first one, which goes with the tracker, and stays when sprints are turned off.
            let tracker = (changes.iter()).position(|change| change.record == Record::Tracker);
            let changes = tracker.map_or(&changes[..], |at| &changes[at..=at]);
            for change in changes.iter().rev() {
                undo(transaction, &operation, at, change)?;
            }
            Ok(())
        })
    }
}

fn undo(
    transaction: &Writing<'_>,
    operation: &Operation<'_>,
    at: Place,
    change: &Kept,
) -> Result<(), RecordError> {
    if change.record == Record::Folder
        || (change.record, change.action) == (Record::Item, Action::Move)
    {
        return around::undo_folder(transaction, operation, at, change);
    }
    let id = change.id.ok_or(RecordError::ChangeStays)?;
    match (change.record, change.action, &change.before, &change.after) {
        (Record::Project, ..) => around::undo_project(transaction, operation, change, id),
        (Record::Reminder, ..) => {
            around::undo_reminder(transaction, operation, at.workspace, change, id)
        }
        (Record::Announcement, ..) => {
            around::undo_announcement(transaction, operation, at, change, id)
        }
        (Record::Comment, Action::Change, Some(before), Some(after)) => {
            let (ticket, text) = transaction
                .prepare_cached("SELECT ticket_id, text FROM comments WHERE id = ?1")?
                .query_row([id], |row| {
                    Ok((row.get::<_, Id>(0)?, row.get::<_, String>(1)?))
                })
                .optional()?
                .ok_or(RecordError::ChangedSince)?;
            if after["text"] != text {
                return Err(RecordError::ChangedSince);
            }
            transaction.execute(
                "UPDATE comments SET text = ?2, revision = revision + 1, updated_at = ?3 WHERE id = ?1",
                params![id, before["text"].as_str(), Moment(operation.at)],
            )?;
            operation.changed(Record::Comment, id, after, before)?;
            touch(transaction, operation, ticket)
        }
        (Record::ReviewComment, Action::Create, _, Some(after)) => {
            check_row(transaction, "review_comments", id, after)?;
            reviews::delete_comment(transaction, operation, id)
        }
        (Record::ReviewComment, Action::Change, Some(before), Some(after)) => {
            check_row(transaction, "review_comments", id, after)?;
            transaction.execute(
                "UPDATE review_comments SET text = ?2, revision = revision + 1, updated_at = ?3 WHERE id = ?1",
                params![id, before["text"].as_str(), Moment(operation.at)],
            )?;
            operation.changed(Record::ReviewComment, id, after, before)
        }
        (Record::Item, Action::Create, _, Some(_)) => {
            let kind = items::kind_of(transaction, at, id)?;
            check_creation(transaction, change)?;
            items::delete(transaction, operation, id)?;
            operation.took_back(Record::Item, id, &kind)
        }
        (Record::Item, Action::Change, Some(before), Some(after)) => {
            let item = items::find(transaction, at, id)?.ok_or(RecordError::ItemNotFound)?;
            let mut said = items::kept(&item)?;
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
            items::save(transaction, operation, item, item_details(&said)?)?;
            Ok(())
        }
        (Record::Ticket, _, before, after) => {
            let project = at.project.ok_or(RecordError::ProjectNotFound)?;
            let tracker = trackers::find(
                transaction,
                TrackerAt {
                    workspace_id: at.workspace,
                    project_id: project,
                    id: tracker_of(transaction, id)?,
                },
            )?;
            undo_ticket(transaction, operation, &tracker, change, (before, after))
        }
        (Record::Tracker | Record::Column | Record::Sprint, _, before, Some(after)) => {
            let project_id = at.project.ok_or(RecordError::ProjectNotFound)?;
            let tracker = match change.record {
                Record::Column => tracker_with(transaction, "tracker_columns", id)?,
                Record::Sprint => tracker_with(transaction, "sprints", id)?,
                _ => Some(id),
            };
            let at = TrackerAt {
                workspace_id: at.workspace,
                project_id,
                id: tracker.ok_or(RecordError::TrackerNotFound)?,
            };
            let tracker = trackers::find(transaction, at)?;
            undo_tracker(
                transaction,
                operation,
                tracker,
                change,
                (before.as_ref(), after),
            )
        }
        (Record::Criterion, Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            let ticket = ticket_of(transaction, "criteria", id)?;
            transaction.execute("DELETE FROM criteria WHERE id = ?1", [id])?;
            operation.deleted_for_good(Record::Criterion, id)?;
            touch(transaction, operation, ticket)
        }
        (Record::Criterion, Action::Change, Some(before), Some(after)) => {
            check_row(transaction, "criteria", id, after)?;
            transaction.execute(
                "UPDATE criteria SET text = ?2, is_done = ?3 WHERE id = ?1",
                params![id, before["text"].as_str(), before["isDone"].as_bool()],
            )?;
            operation.changed(Record::Criterion, id, after, before)?;
            touch(
                transaction,
                operation,
                ticket_of(transaction, "criteria", id)?,
            )
        }
        (Record::Comment, Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            let ticket = ticket_of(transaction, "comments", id)?;
            transaction.execute("DELETE FROM comments WHERE id = ?1", [id])?;
            operation.deleted_for_good(Record::Comment, id)?;
            touch(transaction, operation, ticket)
        }
        (Record::Link, Action::Create, _, Some(pair)) => {
            let [one, other]: [Id; 2] = read(pair.clone())?;
            let gone = transaction.execute(
                "DELETE FROM links WHERE one = ?1 AND other = ?2",
                [one, other],
            )?;
            check_done(gone)?;
            operation.linked(one, other, false)
        }
        (Record::Link, Action::Delete, Some(pair), _) => {
            let [one, other]: [Id; 2] = read(pair.clone())?;
            for id in [one, other] {
                items::kind_of(transaction, at, id)?;
            }
            check_done(items::insert_link(transaction, one, other)?.into())?;
            operation.linked(one, other, true)
        }
        (Record::Pin, action, before, after) => {
            let pin = before.as_ref().or(after.as_ref());
            let pin = pin.ok_or(RecordError::ChangeStays)?;
            let page = read(pin["page"].clone())?;
            let what = (pins::column_of(transaction, at, id)?, id);
            pins::set(
                transaction,
                operation,
                at,
                what,
                page,
                action == Action::Delete,
            )
        }
        (Record::Reference, Action::Create, _, Some(pair)) => {
            let [ticket, item]: [Id; 2] = read(pair.clone())?;
            let gone = transaction.execute(
                "DELETE FROM ticket_links WHERE ticket_id = ?1 AND item_id = ?2",
                [ticket, item],
            )?;
            check_done(gone)?;
            operation.referred(ticket, item, false)?;
            touch(transaction, operation, ticket)
        }
        (Record::Reference, Action::Delete, Some(pair), _) => {
            let [ticket, item]: [Id; 2] = read(pair.clone())?;
            tracker_of(transaction, ticket)?;
            items::kind_of(transaction, at, item)?;
            let made = transaction.execute(
                "INSERT INTO ticket_links (ticket_id, item_id) VALUES (?1, ?2)
                 ON CONFLICT (ticket_id, item_id) DO NOTHING",
                [ticket, item],
            )?;
            check_done(made)?;
            operation.referred(ticket, item, true)?;
            touch(transaction, operation, ticket)
        }
        (Record::PullRequest, Action::Create, _, Some(link)) => {
            let link: LinkedPullRequest = read(link.clone())?;
            let gone =
                transaction.execute("DELETE FROM ticket_pull_requests WHERE id = ?1", [link.id])?;
            check_done(gone)?;
            operation.linked_pull_request(id, &link, false)?;
            touch(transaction, operation, id)
        }
        (Record::PullRequest, Action::Delete, Some(link), _) => {
            let link: LinkedPullRequest = read(link.clone())?;
            tracker_of(transaction, id)?;
            let project = at.project.ok_or(RecordError::ChangeStays)?;
            reviews::check_codebase(transaction, project, link.codebase_id)?;
            check_done(tickets::insert_pull_request(transaction, id, &link)?)?;
            operation.linked_pull_request(id, &link, true)?;
            touch(transaction, operation, id)
        }
        _ => Err(RecordError::ChangeStays),
    }
}

fn undo_ticket(
    transaction: &Writing<'_>,
    operation: &Operation<'_>,
    tracker: &Tracker,
    change: &Kept,
    states: (&Option<Value>, &Option<Value>),
) -> Result<(), RecordError> {
    let id = change.id.ok_or(RecordError::ChangeStays)?;
    let ticket = tickets::find(transaction, tracker.id, id)?;
    match (change.action, states) {
        (Action::Create, (_, Some(_))) => {
            check_creation(transaction, change)?;
            tickets::delete(transaction, operation, id)?;
            operation.took_back(Record::Ticket, id, &ticket.summary.kind)
        }
        (Action::Change, (Some(before), Some(after))) => {
            let now = parts_of_ticket(&said_of(&ticket)?);
            let (before, after) = (parts_of_ticket(before), parts_of_ticket(after));
            let parts = changed_parts(&before, &after);
            if parts.iter().any(|part| now[part] != after[part]) {
                return Err(RecordError::ChangedSince);
            }
            let mut back = ticket.clone();
            back.summary.updated_at = operation.at;
            for part in parts {
                let value = before[&part].clone();
                let property = match part.as_str() {
                    "title" => {
                        back.summary.title = read(value)?;
                        continue;
                    }
                    "description" => {
                        back.description = read(value)?;
                        continue;
                    }
                    "parentId" => "epic",
                    "columnId" => "column",
                    "sprintId" => "sprint",
                    name => name,
                };
                // What it goes back to can be gone by now, so it is a choice like any other.
                let property: TicketProperty = read(json!({"name": property, "value": value}))?;
                tickets::set(transaction, tracker, &mut back.summary, &property)?;
            }
            if (&back.summary.title, &back.description)
                != (&ticket.summary.title, &ticket.description)
            {
                back.summary.revision += 1;
            }
            tickets::save(transaction, operation, &ticket, &back)
        }
        (Action::Move, (Some(before), Some(after))) => {
            let (before, after): (TicketSpot, TicketSpot) =
                (read(before.clone())?, read(after.clone())?);
            let stands = TicketSpot {
                before_id: tickets::next_of(transaction, tracker.id, &ticket.summary)?,
            };
            if stands != after {
                return Err(RecordError::ChangedSince);
            }
            let place = tickets::place_for(transaction, tracker.id, id, before)?;
            transaction.execute(
                "UPDATE tickets SET place = ?2 WHERE id = ?1",
                params![id, place],
            )?;
            operation.moved(Record::Ticket, id, after, before)
        }
        _ => Err(RecordError::ChangeStays),
    }
}

/// Takes back what was done to a tracker itself, to one of its columns or to one of its sprints.
fn undo_tracker(
    transaction: &Writing<'_>,
    operation: &Operation<'_>,
    mut tracker: Tracker,
    change: &Kept,
    (before, after): (Option<&Value>, &Value),
) -> Result<(), RecordError> {
    let id = change.id.ok_or(RecordError::ChangeStays)?;
    match (change.record, change.action, before) {
        (Record::Tracker, Action::Create, _) => {
            check_creation(transaction, change)?;
            trackers::delete_one(transaction, operation, id)
        }
        (Record::Tracker, Action::Change, Some(before)) => {
            let now = tracker.clone();
            let mut details = value(&now.details)?;
            around::go_back(&mut details, &before["details"], &after["details"])?;
            tracker.details = read(details)?;
            tracker.revision += 1;
            tracker.updated_at = operation.at;
            trackers::save(transaction, &tracker)?;
            operation.changed(Record::Tracker, id, &now, &tracker)
        }
        (Record::Column, Action::Change, Some(before)) => {
            let column = (tracker.columns.iter_mut().find(|column| column.id == id))
                .ok_or(RecordError::ColumnNotFound)?;
            let now = column.clone();
            if value(&now.name)? != after["name"] {
                return Err(RecordError::ChangedSince);
            }
            column.name = read(before["name"].clone())?;
            trackers::save_column(transaction, column)?;
            operation.changed(Record::Column, id, &now, column)
        }
        (Record::Sprint, Action::Create, _) => {
            check_creation(transaction, change)?;
            transaction.execute("DELETE FROM sprints WHERE id = ?1", [id])?;
            operation.deleted_for_good(Record::Sprint, id)
        }
        (Record::Sprint, Action::Change, Some(before)) => {
            let now = trackers::find_sprint(transaction, tracker.id, id)?;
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
                && (trackers::sprints_of(transaction, tracker.id)?.iter()).any(is_running)
            {
                return Err(RecordError::SprintRunning);
            }
            trackers::save_sprint(transaction, &back)?;
            operation.changed(Record::Sprint, id, &now, &back)
        }
        _ => Err(RecordError::ChangeStays),
    }
}

/// What was created goes as a whole with what its own app put into it, so nobody else may have changed it since, or put
/// something into it.
pub(super) fn check_creation(
    transaction: &Transaction<'_>,
    change: &Kept,
) -> Result<(), RecordError> {
    let id = change.id.ok_or(RecordError::ChangeStays)?;
    let after = change.after.as_ref().ok_or(RecordError::ChangeStays)?;
    let is_changed = match change.record {
        Record::Criterion => return check_row(transaction, "criteria", id, after),
        Record::Comment => return check_row(transaction, "comments", id, after),
        Record::ReviewComment => return check_row(transaction, "review_comments", id, after),
        Record::Project => {
            // What an app put into its own project goes with it, and nothing that anybody else did there. What was deleted
            // for good says nothing any more.
            transaction
                .prepare_cached(
                    "SELECT 1 FROM changes JOIN operations ON operations.id = operation_id
                     WHERE project_id = ?1 AND number > ?2 AND actor <> ?3 AND undoes IS NULL
                     AND coalesce(before, after) IS NOT NULL",
                )?
                .exists(params![id, change.number, change.actor])?
        }
        Record::Tracker => {
            // What an app put into its own tracker goes with it, and nothing that anybody else did there.
            transaction
                .prepare_cached(
                    "WITH inside (id) AS (SELECT ?1
                       UNION ALL SELECT id FROM tracker_columns WHERE tracker_id = ?1
                       UNION ALL SELECT id FROM sprints WHERE tracker_id = ?1
                       UNION ALL SELECT id FROM tickets WHERE tracker_id = ?1
                       UNION ALL SELECT id FROM criteria WHERE ticket_id IN (SELECT id FROM tickets WHERE tracker_id = ?1)
                       UNION ALL SELECT id FROM comments WHERE ticket_id IN (SELECT id FROM tickets WHERE tracker_id = ?1))
                     SELECT 1 FROM changes JOIN operations ON operations.id = operation_id
                     WHERE record_id IN (SELECT id FROM inside) AND number > ?2 AND actor <> ?3 AND undoes IS NULL
                     UNION ALL SELECT 1 FROM attachments WHERE ticket_id IN (SELECT id FROM inside)",
                )?
                .exists(params![id, change.number, change.actor])?
        }
        Record::Ticket => {
            check_own(transaction, change, id)?;
            // What others put into it would go with it.
            !tickets::parts_of(transaction, id)?.is_empty()
                || transaction
                    .prepare_cached(
                        "SELECT 1 FROM comments JOIN people ON people.id = author_id
                         WHERE ticket_id = ?1 AND app IS NOT ?2
                         UNION ALL SELECT 1 FROM attachments WHERE ticket_id = ?1
                         UNION ALL SELECT 1 FROM changes JOIN operations ON operations.id = operation_id
                         WHERE record = 'criterion' AND actor <> ?3
                         AND record_id IN (SELECT id FROM criteria WHERE ticket_id = ?1)",
                    )?
                    .exists(params![id, change.actor.app(), change.actor])?
        }
        Record::Sprint => {
            check_own(transaction, change, id)?;
            let tracker =
                tracker_with(transaction, "sprints", id)?.ok_or(RecordError::TrackerNotFound)?;
            let sprint = trackers::find_sprint(transaction, tracker, id)?;
            sprint.state != SprintState::Planned
                || !tickets::of_sprint(transaction, tracker, id)?.is_empty()
        }
        _ => return check_own(transaction, change, id),
    };
    match is_changed {
        true => Err(RecordError::ChangedSince),
        false => Ok(()),
    }
}

/// Nobody else may have changed the record itself since.
fn check_own(transaction: &Transaction<'_>, change: &Kept, id: Id) -> Result<(), RecordError> {
    let is_changed = transaction
        .prepare_cached(
            "SELECT 1 FROM changes JOIN operations ON operations.id = operation_id
             WHERE record_id = ?1 AND number > ?2 AND actor <> ?3 AND undoes IS NULL",
        )?
        .exists(params![id, change.number, change.actor])?;
    match is_changed {
        true => Err(RecordError::ChangedSince),
        false => Ok(()),
    }
}

/// The criterion or the comment must say what it said after the change.
fn check_row(
    transaction: &Transaction<'_>,
    table: &str,
    id: Id,
    after: &Value,
) -> Result<(), RecordError> {
    let is_same = transaction
        .prepare(&format!(
            "SELECT 1 FROM {table} WHERE id = ?1 AND text = ?2{}",
            if table == "criteria" {
                " AND is_done = ?3"
            } else {
                " AND revision = ?3"
            }
        ))?
        .exists(params![
            id,
            after["text"].as_str(),
            match table {
                "criteria" => i64::from(after["isDone"] == true),
                _ => after["revision"].as_i64().unwrap_or_default(),
            }
        ])?;
    match is_same {
        true => Ok(()),
        false => Err(RecordError::ChangedSince),
    }
}

/// A link that is as it was before already was changed by somebody else.
fn check_done(rows: usize) -> Result<(), RecordError> {
    match rows {
        0 => Err(RecordError::ChangedSince),
        _ => Ok(()),
    }
}

fn tracker_of(transaction: &Transaction<'_>, ticket: Id) -> Result<Id, RecordError> {
    one(
        transaction,
        "SELECT tracker_id FROM tickets WHERE id = ?1",
        ticket,
    )
}

fn ticket_of(transaction: &Transaction<'_>, table: &str, id: Id) -> Result<Id, RecordError> {
    one(
        transaction,
        &format!("SELECT ticket_id FROM {table} WHERE id = ?1"),
        id,
    )
}

fn one(transaction: &Transaction<'_>, sql: &str, id: Id) -> Result<Id, RecordError> {
    (transaction.prepare_cached(sql)?)
        .query_row([id], |row| row.get(0))
        .map_err(|error| match error {
            rusqlite::Error::QueryReturnedNoRows => RecordError::TicketNotFound,
            error => error.into(),
        })
}

fn touch(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    ticket: Id,
) -> Result<(), RecordError> {
    let tracker = tracker_of(transaction, ticket)?;
    tickets::touch(transaction, tracker, ticket, operation.at)?;
    Ok(())
}
