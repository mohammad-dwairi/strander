use time::OffsetDateTime;

use super::{item, project, tracker};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::code::{codebase, linked_folder, review};
use crate::records::content::item::item_at;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record};
use crate::records::places::project::project_at;
use crate::records::tracker::board::{TrackerAt, check_revision};
use crate::records::tracker::ticket;

impl Store {
    pub(super) fn unlink_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            let Some(codebase) = codebase::find(transaction, project, id)? else {
                return Ok(());
            };
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            review::delete_all_of(transaction, &operation, id)?;
            ticket::link::remove_all_to_codebase(transaction, id)?;
            codebase::remove(transaction, id)?;
            operation.deleted(Record::Codebase, id, &codebase)
        })
    }

    pub(super) fn unlink_folder(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            let Some(linked) = linked_folder::find(transaction, project, id)? else {
                return Ok(());
            };
            linked_folder::remove(transaction, id)?;
            at.begin(transaction, OffsetDateTime::now_utc())?.deleted(
                Record::LinkedFolder,
                id,
                &linked,
            )
        })
    }

    pub(super) fn delete_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            item_at(transaction, at, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            item::delete(transaction, &operation, id)
        })
    }

    pub(super) fn delete_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write(|transaction| {
            self.check_open(transaction, workspace, Some(id))?;
            project_at(transaction, workspace, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let operation = Operation::begin(transaction, workspace, Some(id), now)?;
            project::delete(transaction, &operation, id)
        })
    }

    pub(super) fn delete_tracker(&self, at: TrackerAt, revision: u32) -> Result<(), RecordError> {
        self.write_tracker(at, |transaction, place, found| {
            check_revision(&found, revision)?;
            let operation = place.begin(transaction, OffsetDateTime::now_utc())?;
            tracker::delete(transaction, &operation, at.id)
        })
    }
}
