use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::tracker::board::TrackerAt;

impl Records {
    /// Deletes the project `id` of `workspace` and its items for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_project`] does.
    pub async fn delete_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_project(workspace, id, revision))
            .await
    }

    /// Deletes the item `id` and its links for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, when the item was changed since, and when the records
    /// cannot be read or written.
    pub async fn delete_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_item(workspace, project, id, revision))
            .await
    }

    /// Takes the codebase `id` out of `project`, if it is there, with the reviews that were not sent. Its folder stays as it is.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, and when the records cannot be read or written.
    pub async fn unlink_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.unlink_codebase(workspace, project, id))
            .await
    }

    /// Takes the linked folder `id` out of `project`, if it is there. The folder itself stays as it is.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, and when the records cannot be read or written.
    pub async fn unlink_folder(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.unlink_folder(workspace, project, id))
            .await
    }

    /// Deletes the tracker with all of its tickets for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_tracker`] does.
    pub async fn delete_tracker(&self, at: TrackerAt, revision: u32) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_tracker(at, revision))
            .await
    }
}
