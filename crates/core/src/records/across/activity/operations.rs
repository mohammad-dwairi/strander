use std::ops::Range;

use time::OffsetDateTime;

use super::{Activity, ChangedText};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// What was done last in a project, or in all of the workspace without one, the last first and at most `most`: the items
    /// and tickets that were created and changed, by the person and by apps, with who did it. What was undone says so, and
    /// what was deleted for good is not there.
    ///
    /// # Errors
    ///
    /// Fails when the workspace or the project in it does not exist, and when the records cannot be read.
    pub async fn list_activity(
        &self,
        workspace: Id,
        project: Option<Id>,
        most: usize,
    ) -> Result<Vec<Activity>, RecordError> {
        self.on_disk(move |store| store.list_activity(workspace, project, None, most))
            .await
    }

    /// The same for what was done `during` some time, such as a day of the person, in all of the workspace.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_activity_during(
        &self,
        workspace: Id,
        during: Range<OffsetDateTime>,
        most: usize,
    ) -> Result<Vec<Activity>, RecordError> {
        self.on_disk(move |store| store.list_activity(workspace, None, Some(during), most))
            .await
    }

    /// The one with this id as the list has it, and the workspace it was done in. Of Personal nothing is told to whoever may not
    /// use it.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn find_activity(&self, id: u32) -> Result<Option<(Id, Activity)>, RecordError> {
        self.on_disk(move |store| store.find_activity(id)).await
    }

    /// What was written before and after the change `id`, or nothing when it changed no text.
    ///
    /// # Errors
    ///
    /// Fails when the change is not known any more, and when the records cannot be read.
    pub async fn read_change(
        &self,
        workspace: Id,
        id: u32,
    ) -> Result<Option<ChangedText>, RecordError> {
        self.on_disk(move |store| store.read_change(workspace, id))
            .await
    }
}
