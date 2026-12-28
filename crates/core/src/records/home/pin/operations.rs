use super::{Pin, PinPage};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// What is pinned to the home page of `project`, or to Home without one, in the order in which it was.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_pins(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Pin>, RecordError> {
        self.on_disk(move |store| store.list_pins(workspace, project))
            .await
    }

    /// Pins the item or the tracker `id` of `project`, or of the workspace itself without one, to a home page, or takes it
    /// from there. What is as it is asked for stays so. It changes the revision of nothing.
    ///
    /// # Errors
    ///
    /// Fails when it does not exist there, when it is in no project and `page` is the one of its project, when there are
    /// [`MOST_PINS`](super::MOST_PINS) on the page, and when the records cannot be read or written.
    pub async fn set_pin(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        page: PinPage,
        is_pinned: bool,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.set_pin(workspace, project, id, page, is_pinned))
            .await
    }
}
