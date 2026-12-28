use super::{Found, FoundRecord, FoundRecords, Whereabouts};
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::Records;
use crate::records::tracker::board::TrackerKey;

impl Records {
    /// The projects, items, trackers and tickets of every workspace that have all the words of `text` in them, at most `most`. The ones with
    /// the words in their names come first.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn search(&self, text: Line<200>, most: usize) -> Result<Vec<Found>, RecordError> {
        self.on_disk(move |store| store.search(&text, most)).await
    }

    /// The same in one workspace, or in one project of it, with at most `most` of each group.
    ///
    /// # Errors
    ///
    /// Fails when the workspace or the project in it does not exist, and when the records cannot be read.
    pub async fn search_in(
        &self,
        workspace: Id,
        project: Option<Id>,
        text: Line<200>,
        most: usize,
    ) -> Result<FoundRecords, RecordError> {
        self.on_disk(move |store| store.search_in(workspace, project, &text, most))
            .await
    }

    /// The project, the item, the tracker or the ticket `id` of a workspace, or nothing when it has none, also when another
    /// workspace has it.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn look_up(&self, workspace: Id, id: Id) -> Result<Option<FoundRecord>, RecordError> {
        self.on_disk(move |store| store.look_up(workspace, id))
            .await
    }

    /// Where the project, the item, the tracker or the ticket `id` is, or nothing when there is none.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn whereabouts(&self, id: Id) -> Result<Option<Whereabouts>, RecordError> {
        self.on_disk(move |store| store.whereabouts(id)).await
    }

    /// The tickets that are called `key` and `number`, as in `PAY-12`. Two workspaces can each have one.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn tickets_named(
        &self,
        key: TrackerKey,
        number: u32,
    ) -> Result<Vec<Whereabouts>, RecordError> {
        self.on_disk(move |store| store.tickets_named(&key, number))
            .await
    }
}
