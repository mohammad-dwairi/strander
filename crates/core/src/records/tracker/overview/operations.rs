use super::{Board, TrackerSummary};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::tracker::board::TrackerAt;

impl Records {
    /// Every tracker of `project`, the oldest first, with how much there is to do in it.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_trackers(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<TrackerSummary>, RecordError> {
        self.on_disk(move |store| store.list_trackers(workspace, project))
            .await
    }

    /// The tracker `at` with its sprints and tickets, all that its board and its backlog show.
    ///
    /// # Errors
    ///
    /// Fails when the project or the tracker in it does not exist, and when the records cannot be read.
    pub async fn read_board(&self, at: TrackerAt) -> Result<Board, RecordError> {
        self.on_disk(move |store| store.read_board(at)).await
    }
}
