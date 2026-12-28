use super::{Announcement, AnnouncementDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Every announcement of `project`, or of the workspace itself without one, the newest first.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_announcements(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Announcement>, RecordError> {
        self.on_disk(move |store| store.list_announcements(workspace, project))
            .await
    }

    /// Creates the announcement `id`. A second call with the same ids gives the one that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, when there are [`MOST_ANNOUNCEMENTS`](super::MOST_ANNOUNCEMENTS) there, and when the records
    /// cannot be read or written.
    pub async fn create_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        details: AnnouncementDetails,
    ) -> Result<Announcement, RecordError> {
        self.on_disk(move |store| store.create_announcement(workspace, project, id, details))
            .await
    }

    /// Replaces what the announcement `id` says, when it still is at `revision`. Its author and its date stay.
    ///
    /// # Errors
    ///
    /// Fails when the announcement does not exist there or was changed since, and when the records cannot be read or
    /// written.
    pub async fn change_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: AnnouncementDetails,
    ) -> Result<Announcement, RecordError> {
        self.on_disk(move |store| {
            store.change_announcement(workspace, project, id, revision, details)
        })
        .await
    }

    /// Deletes the announcement `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_announcement`] does.
    pub async fn delete_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_announcement(workspace, project, id, revision))
            .await
    }
}
