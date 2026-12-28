use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::tracker::board::TrackerAt;
use crate::records::tracker::sprint::{Sprint, SprintDetails};

impl Records {
    /// Plans the sprint `id`, behind all others. A second call with the same ids gives the sprint that is there.
    ///
    /// # Errors
    ///
    /// Fails when the tracker does not exist or has [`MOST_SPRINTS`](crate::records::MOST_SPRINTS) already, and when the records cannot be read or
    /// written.
    pub async fn create_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.create_sprint(at, id, details))
            .await
    }

    /// Replaces the goal and the days of the sprint `id`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the sprint in it does not exist, when the sprint was changed since, and when the records
    /// cannot be read or written.
    pub async fn change_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.change_sprint(at, id, revision, details))
            .await
    }

    /// Starts the sprint `id` with these details, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_sprint`] does, when the sprint was started before, and when another one runs.
    pub async fn start_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.start_sprint(at, id, revision, details))
            .await
    }

    /// Finishes the sprint `id` and keeps what was done in it. Its tickets that are not done go to the sprint `next`, or back to
    /// the backlog without one.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or one of the sprints in it does not exist, when `id` does not run or `next` was started
    /// before, and when the records cannot be read or written.
    pub async fn finish_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        next: Option<Id>,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.finish_sprint(at, id, next))
            .await
    }

    /// Deletes the sprint `id`, when it still is at `revision` and was not started. Its tickets go back to the backlog.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_sprint`] does, and when the sprint was started.
    pub async fn delete_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_sprint(at, id, revision))
            .await
    }
}
