use rusqlite::{Transaction, params};
use serde::Serialize;
use serde_json::Value;

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::code::review;
use crate::records::database::changes::{Kept, Record, value};
use crate::records::tracker::sprint::SprintState;
use crate::records::tracker::ticket::{comment, criterion};
use crate::records::tracker::{sprint, ticket};

/// What was created goes as a whole with what its own app put into it, so nobody else may have changed it since, or put
/// something into it.
pub(in crate::records::across) fn check_creation(
    transaction: &Transaction<'_>,
    change: &Kept,
) -> Result<(), RecordError> {
    let id = change.id.ok_or(RecordError::ChangeStays)?;
    let after = change.after.as_ref().ok_or(RecordError::ChangeStays)?;
    let is_changed = match change.record {
        Record::Criterion => {
            let (_, now) = criterion::find(transaction, id)?.ok_or(RecordError::ChangedSince)?;
            return check_says(&now, after, &["text", "isDone"]);
        }
        Record::Comment => {
            let (_, now) = comment::find(transaction, id)?.ok_or(RecordError::ChangedSince)?;
            return check_says(&now, after, &["text", "revision"]);
        }
        Record::ReviewComment => {
            let now = review::find_comment(transaction, id)?.ok_or(RecordError::ChangedSince)?;
            return check_says(&now, after, &["text", "revision"]);
        }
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
            !ticket::parts_of(transaction, id)?.is_empty()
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
                sprint::tracker_of(transaction, id)?.ok_or(RecordError::TrackerNotFound)?;
            let sprint = sprint::find(transaction, tracker, id)?;
            sprint.state != SprintState::Planned
                || !ticket::of_sprint(transaction, tracker, id)?.is_empty()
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

/// The record must still say `parts` as it did after the change.
pub(super) fn check_says(
    now: &impl Serialize,
    after: &Value,
    parts: &[&str],
) -> Result<(), RecordError> {
    let now = value(now)?;
    match parts.iter().all(|part| now[part] == after[part]) {
        true => Ok(()),
        false => Err(RecordError::ChangedSince),
    }
}

/// A link that is as it was before already was changed by somebody else.
pub(super) fn check_done(is_done: bool) -> Result<(), RecordError> {
    match is_done {
        true => Ok(()),
        false => Err(RecordError::ChangedSince),
    }
}
