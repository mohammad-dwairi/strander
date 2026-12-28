use super::Destination;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Moves the item or the folder `id` out of its place into another project or workspace, behind everything there. A folder
    /// takes all that is in it along. The links to what stays behind and the pins there are gone by it, and what the changes
    /// say of what was moved goes along. No revision changes.
    ///
    /// # Errors
    ///
    /// Fails when one of the two places or the folder in the new one does not exist, when the item or the folder is not in the
    /// old one, when it is a scratch, when the new place is full or is the old one, when a folder there has the same name,
    /// and when the records cannot be read or written.
    pub async fn move_elsewhere(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        to: Destination,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.move_elsewhere(workspace, project, id, to))
            .await
    }
}
