use super::{LastSaved, Workspace};
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::Records;
use crate::records::database::Store;

impl Records {
    /// Every workspace, Personal first and then the oldest. Everybody has Personal, also at the first start.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn list_workspaces(&self) -> Result<Vec<Workspace>, RecordError> {
        self.on_disk(Store::list_workspaces).await
    }

    /// Creates the workspace `id`. A second call with the same id gives the workspace that is there, so a call whose
    /// answer was lost can be made again.
    ///
    /// # Errors
    ///
    /// Fails when there are [`MOST_WORKSPACES`](super::MOST_WORKSPACES) beside Personal already, and when the records cannot be read or written.
    pub async fn create_workspace(
        &self,
        id: Id,
        name: Line<80>,
        initials: Option<Line<2>>,
    ) -> Result<Workspace, RecordError> {
        self.on_disk(move |store| store.create_workspace(id, name, initials))
            .await
    }

    /// Gives the workspace `id` this name and these letters of its badge, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when it is Personal, when the workspace is gone or was changed since, and when the records cannot be read or written.
    pub async fn change_workspace(
        &self,
        id: Id,
        revision: u32,
        name: Line<80>,
        initials: Option<Line<2>>,
    ) -> Result<Workspace, RecordError> {
        self.on_disk(move |store| store.change_workspace(id, revision, name, initials))
            .await
    }

    /// When an item of `workspace` was last saved, of any of its projects or of the workspace itself, or a reminder. A link
    /// and a deletion count too. The dates of the workspace and of its projects are in these.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn last_saved(&self, workspace: Id) -> Result<LastSaved, RecordError> {
        self.on_disk(move |store| store.last_saved(workspace)).await
    }
}
