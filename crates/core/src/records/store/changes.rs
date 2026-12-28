//! The record of what was changed, by whom and when, written with the change itself or not at all. It is there for whoever
//! has to tell, undo or send on what happened.
//!
//! What it says of a record goes when that is deleted for good, and the rest after [`KEPT`].

use rusqlite::{OptionalExtension, Transaction, params};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use time::{Duration, OffsetDateTime};

use super::Writing;
use super::columns::{Json, Moment, Word};
use crate::records::{Actor, LinkedPullRequest, PinPage, RecordError};
use crate::values::Id;

/// How long a change is kept.
pub(super) const KEPT: Duration = Duration::days(90);
/// An item is saved each time that a person rests from typing. The saves of one record that follow each other within this
/// time are one change.
const ONE_CHANGE: Duration = Duration::minutes(10);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum Record {
    Workspace,
    Project,
    Folder,
    Item,
    Link,
    Reminder,
    Announcement,
    /// Between a home page and an item or a tracker, whose id it has.
    Pin,
    Codebase,
    Review,
    /// What a review says of some lines.
    ReviewComment,
    Tracker,
    Column,
    Sprint,
    Ticket,
    Criterion,
    Comment,
    Attachment,
    /// Between a ticket and a plan, a document or a canvas.
    Reference,
    /// Between a ticket and a pull request on GitHub.
    PullRequest,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum Action {
    Create,
    Change,
    Move,
    Sort,
    Delete,
}

/// Where a folder or an item is: in which folder, and right before what there. It is what a move is asked for with, so
/// that a move can be done again, or back, whatever else has moved since.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Spot {
    pub(super) folder_id: Option<Id>,
    pub(super) before_id: Option<Id>,
}

/// The same when it was in another place before, of another project or workspace. Such a move does not go back by itself,
/// because what it was linked with there is not any more.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct FarSpot {
    pub(super) workspace_id: Id,
    pub(super) project_id: Option<Id>,
    pub(super) folder_id: Option<Id>,
}

/// One thing that somebody does in a workspace, to which its changes are added.
pub(super) struct Operation<'t> {
    transaction: &'t Transaction<'t>,
    id: i64,
    project: Option<Id>,
    pub(super) at: OffsetDateTime,
    /// Whether a save goes on with the one before it. What an app does is told step by step, so that the person can undo
    /// each, and so is an undoing.
    joins: bool,
}

impl<'t> Operation<'t> {
    pub(super) fn begin(
        transaction: &'t Writing<'t>,
        workspace: Id,
        project: Option<Id>,
        at: OffsetDateTime,
    ) -> Result<Self, RecordError> {
        transaction.execute(
            "INSERT INTO operations (workspace_id, actor, began_at, at) VALUES (?1, ?2, ?3, ?3)",
            params![workspace, transaction.actor, Moment(at)],
        )?;
        Ok(Self {
            transaction,
            id: transaction.last_insert_rowid(),
            project,
            at,
            joins: *transaction.actor == Actor::Person,
        })
    }

    /// Says that it takes back what the operation `id` did.
    pub(super) fn undoes(&mut self, id: i64) -> Result<(), RecordError> {
        self.joins = false;
        self.transaction.execute(
            "UPDATE operations SET undoes = ?2 WHERE id = ?1",
            [self.id, id],
        )?;
        Ok(())
    }

    pub(super) fn created(
        &self,
        record: Record,
        id: Id,
        after: &impl Serialize,
    ) -> Result<(), RecordError> {
        self.add(Action::Create, record, Some(id), None, Some(value(after)?))
    }

    /// Takes the saves right before this one into it, so that an hour of writing is a few changes and not a thousand. An
    /// operation that did more than one thing stays as it is.
    pub(super) fn changed(
        &self,
        record: Record,
        id: Id,
        before: &impl Serialize,
        after: &impl Serialize,
    ) -> Result<(), RecordError> {
        let last = self
            .transaction
            .prepare_cached(
                "SELECT operations.id, began_at, before FROM changes
                 JOIN operations ON operations.id = operation_id
                 WHERE changes.number =
                   (SELECT max(number) FROM changes WHERE record_id = ?1 AND record = ?2)
                 AND action = ?3 AND actor = ?4 AND undoes IS NULL
                 AND NOT EXISTS (SELECT 1 FROM changes other
                   WHERE other.operation_id = operations.id AND other.number <> changes.number)",
            )?
            .query_row(
                params![id, Word(record), Word(Action::Change), Actor::Person],
                |row| Ok((row.get::<_, i64>(0)?, row.get(1)?, row.get(2)?)),
            )
            .optional()?;
        let mut before = value(before)?;
        // A clock that was set back makes a change of its own.
        if self.joins
            && let Some((last, Moment(began_at), Json(first))) = last
            && (Duration::ZERO..ONE_CHANGE).contains(&(self.at - began_at))
        {
            before = first;
            self.transaction
                .execute("DELETE FROM operations WHERE id = ?1", [last])?;
            self.transaction.execute(
                "UPDATE operations SET began_at = ?2 WHERE id = ?1",
                params![self.id, Moment(began_at)],
            )?;
        }
        self.add(
            Action::Change,
            record,
            Some(id),
            Some(before),
            Some(value(after)?),
        )
    }

    pub(super) fn moved(
        &self,
        record: Record,
        id: Id,
        before: impl Serialize,
        after: impl Serialize,
    ) -> Result<(), RecordError> {
        let (before, after) = (value(&before)?, value(&after)?);
        self.add(Action::Move, record, Some(id), Some(before), Some(after))
    }

    /// What is in `folder`, or at the top level, has another order.
    pub(super) fn sorted(
        &self,
        folder: Option<Id>,
        before: &[Id],
        after: &[Id],
    ) -> Result<(), RecordError> {
        let (before, after) = (value(&before)?, value(&after)?);
        self.add(
            Action::Sort,
            Record::Folder,
            folder,
            Some(before),
            Some(after),
        )
    }

    /// A folder is deleted, or a codebase taken out of its project. Nothing that was written goes with it, so what it was
    /// is kept.
    pub(super) fn deleted(
        &self,
        record: Record,
        id: Id,
        before: &impl Serialize,
    ) -> Result<(), RecordError> {
        self.add(Action::Delete, record, Some(id), Some(value(before)?), None)
    }

    /// A record is deleted for good, as the person was told: of what it said nothing stays.
    pub(super) fn deleted_for_good(&self, record: Record, id: Id) -> Result<(), RecordError> {
        self.transaction.execute(
            "UPDATE changes SET before = NULL, after = NULL WHERE record_id = ?1 AND record = ?2",
            params![id, Word(record)],
        )?;
        self.add(Action::Delete, record, Some(id), None, None)
    }

    /// Notes of what kind the record was that this deleted for good, because an app took it back. Nobody wrote that.
    pub(super) fn took_back(
        &self,
        record: Record,
        id: Id,
        kind: &impl Serialize,
    ) -> Result<(), RecordError> {
        self.transaction.execute(
            "UPDATE changes SET after = ?4
             WHERE operation_id = ?1 AND record_id = ?2 AND record = ?3 AND action = 'delete'",
            params![self.id, id, Word(record), Json(json!({ "kind": kind }))],
        )?;
        Ok(())
    }

    /// The same for a project with all that is in it.
    pub(super) fn deleted_project(&self, id: Id) -> Result<(), RecordError> {
        self.transaction.execute(
            "UPDATE changes SET before = NULL, after = NULL WHERE project_id = ?1",
            [id],
        )?;
        self.add(Action::Delete, Record::Project, Some(id), None, None)
    }

    /// Two items are linked, or are not any more.
    pub(super) fn linked(&self, one: Id, other: Id, is_linked: bool) -> Result<(), RecordError> {
        self.paired(Record::Link, one, other, is_linked)
    }

    /// The same for a ticket and an item.
    pub(super) fn referred(
        &self,
        ticket: Id,
        item: Id,
        is_linked: bool,
    ) -> Result<(), RecordError> {
        self.paired(Record::Reference, ticket, item, is_linked)
    }

    /// The same for a ticket and a pull request.
    pub(super) fn linked_pull_request(
        &self,
        ticket: Id,
        link: &LinkedPullRequest,
        is_linked: bool,
    ) -> Result<(), RecordError> {
        self.joined(Record::PullRequest, ticket, value(link)?, is_linked)
    }

    /// An item or a tracker is on a home page, or is not any more.
    pub(super) fn pinned(&self, id: Id, page: PinPage, is_pinned: bool) -> Result<(), RecordError> {
        self.joined(Record::Pin, id, json!({ "page": page }), is_pinned)
    }

    fn paired(
        &self,
        record: Record,
        one: Id,
        other: Id,
        is_linked: bool,
    ) -> Result<(), RecordError> {
        self.joined(record, one, json!([one, other]), is_linked)
    }

    fn joined(
        &self,
        record: Record,
        one: Id,
        link: Value,
        is_linked: bool,
    ) -> Result<(), RecordError> {
        let (action, before, after) = match is_linked {
            true => (Action::Create, None, Some(link)),
            false => (Action::Delete, Some(link), None),
        };
        self.add(action, record, Some(one), before, after)
    }

    fn add(
        &self,
        action: Action,
        record: Record,
        id: Option<Id>,
        before: Option<Value>,
        after: Option<Value>,
    ) -> Result<(), RecordError> {
        self.transaction.execute(
            "INSERT INTO changes (operation_id, project_id, record, record_id, action, before, after)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                self.id,
                self.project,
                Word(record),
                id,
                Word(action),
                before.map(Json),
                after.map(Json)
            ],
        )?;
        Ok(())
    }
}

/// Lets go of the changes that are older than [`KEPT`].
pub(super) fn forget_old(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute(
        "DELETE FROM operations WHERE at < ?1",
        [Moment(OffsetDateTime::now_utc() - KEPT)],
    )?;
    Ok(())
}

pub(super) fn value(record: &impl Serialize) -> Result<Value, RecordError> {
    serde_json::to_value(record).map_err(|error| RecordError::Storage(error.to_string()))
}
