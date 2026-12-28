use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Takes back what the change `id` did, all of it or nothing. What was changed since stays: only the parts that the change
    /// touched go back. An undoing is a change of its own, so to undo that one does it again.
    ///
    /// # Errors
    ///
    /// Fails when the change is not known any more, when it was undone already or is none that can be undone, when what it
    /// touched was changed since, and when the records cannot be read or written.
    pub async fn undo_change(&self, workspace: Id, id: u32) -> Result<(), RecordError> {
        self.on_disk(move |store| store.undo_change(workspace, id))
            .await
    }
}
