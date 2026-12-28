//! One place of a workspace: a project, or the workspace itself. What is done to a record begins with one.

use rusqlite::Transaction;
use time::OffsetDateTime;

use super::workspace::note_saved;
use super::{project, workspace};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::changes::Operation;
use crate::records::database::{Store, Writing};

/// Where items and folders are: a project, or a workspace itself without one.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(in crate::records) struct Place {
    pub(in crate::records) workspace: Id,
    pub(in crate::records) project: Option<Id>,
}

impl Store {
    /// Gives `work` a project that must exist, or the workspace itself.
    pub(in crate::records) fn read_place<T>(
        &self,
        workspace: Id,
        project: Option<Id>,
        work: impl FnOnce(&Transaction<'_>, Place) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.read(|transaction| work(transaction, Place::find(transaction, workspace, project)?))
    }

    /// The same for work that changes what is there.
    pub(in crate::records) fn write_place<T>(
        &self,
        workspace: Id,
        project: Option<Id>,
        work: impl FnOnce(&Writing<'_>, Place) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.write(|transaction| work(transaction, Place::find(transaction, workspace, project)?))
    }
}

impl Place {
    pub(in crate::records) fn find(
        transaction: &Transaction<'_>,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Self, RecordError> {
        workspace::check(transaction, workspace)?;
        if let Some(id) = project {
            project::find(transaction, id)?
                .filter(|project| project.workspace_id == workspace)
                .ok_or(RecordError::ProjectNotFound)?;
        }
        Ok(Self { workspace, project })
    }

    /// Begins an operation that saves something here.
    pub(in crate::records) fn begin<'t>(
        self,
        transaction: &'t Writing<'t>,
        now: OffsetDateTime,
    ) -> Result<Operation<'t>, RecordError> {
        note_saved(transaction, self.workspace, now)?;
        Operation::begin(transaction, self.workspace, self.project, now)
    }
}
