use super::{Tracker, TrackerAt, TrackerDetails, TrackerKey};
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Creates the tracker `at`, with the columns that a new one has, and with a first sprint when it uses them. A second call
    /// with the same ids gives the tracker that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist or has [`MOST_TRACKERS`](super::MOST_TRACKERS) already, when another tracker of the workspace has
    /// the key, and when the records cannot be read or written.
    pub async fn create_tracker(
        &self,
        at: TrackerAt,
        key: TrackerKey,
        details: TrackerDetails,
    ) -> Result<Tracker, RecordError> {
        self.on_disk(move |store| store.create_tracker(at, key, details))
            .await
    }

    /// Replaces the details of the tracker, when it still is at `revision`. Its sprints and points stay when it uses them no
    /// more.
    ///
    /// # Errors
    ///
    /// Fails when the tracker does not exist or was changed since, and when the records cannot be read or written.
    pub async fn change_tracker(
        &self,
        at: TrackerAt,
        revision: u32,
        details: TrackerDetails,
    ) -> Result<Tracker, RecordError> {
        self.on_disk(move |store| store.change_tracker(at, revision, details))
            .await
    }

    /// Gives the column `id` of the tracker another name. The last one wins.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the column in it does not exist, and when the records cannot be read or written.
    pub async fn rename_column(
        &self,
        at: TrackerAt,
        id: Id,
        name: Line<40>,
    ) -> Result<Tracker, RecordError> {
        self.on_disk(move |store| store.rename_column(at, id, name))
            .await
    }
}
