use super::{PinnedNote, PinnedNoteDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Every pinned note of `project`, or of the workspace itself without one, the newest first.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_pinned_notes(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<PinnedNote>, RecordError> {
        self.on_disk(move |store| store.list_pinned_notes(workspace, project))
            .await
    }

    /// Creates the pinned note `id`. A second call with the same ids gives the one that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, when there are [`MOST_PINNED_NOTES`](super::MOST_PINNED_NOTES) there, and when the records
    /// cannot be read or written.
    pub async fn create_pinned_note(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        details: PinnedNoteDetails,
    ) -> Result<PinnedNote, RecordError> {
        self.on_disk(move |store| store.create_pinned_note(workspace, project, id, details))
            .await
    }

    /// Replaces what the pinned note `id` says, when it still is at `revision`. Its author and its date stay.
    ///
    /// # Errors
    ///
    /// Fails when the pinned note does not exist there or was changed since, and when the records cannot be read or
    /// written.
    pub async fn change_pinned_note(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: PinnedNoteDetails,
    ) -> Result<PinnedNote, RecordError> {
        self.on_disk(move |store| {
            store.change_pinned_note(workspace, project, id, revision, details)
        })
        .await
    }

    /// Deletes the pinned note `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_pinned_note`] does.
    pub async fn delete_pinned_note(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_pinned_note(workspace, project, id, revision))
            .await
    }
}
