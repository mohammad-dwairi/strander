use super::{Board, TrackerProgress, TrackerSummary};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::tracker::board::{TrackerAt, columns_of, tracker_of};
use crate::records::tracker::{board, sprint, ticket};

impl Store {
    pub(super) fn list_trackers(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<TrackerSummary>, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            let trackers: Vec<_> = transaction
                .prepare_cached("SELECT * FROM trackers WHERE project_id = ?1 ORDER BY number")?
                .query_map([project], tracker_of)?
                .collect::<Result<_, _>>()?;
            let mut summaries = Vec::new();
            for mut tracker in trackers {
                tracker.columns = columns_of(transaction, tracker.id)?;
                let running = match tracker.details.uses_sprints {
                    true => sprint::running(transaction, tracker.id)?,
                    false => None,
                };
                let all = ticket::count(transaction, tracker.id, None)?;
                let (tickets, under_way, done) = match &running {
                    Some(sprint) => ticket::count(transaction, tracker.id, Some(sprint.id))?,
                    None => all,
                };
                summaries.push(TrackerSummary {
                    tracker,
                    open: all.0 - all.2,
                    running,
                    progress: TrackerProgress {
                        tickets,
                        under_way,
                        done,
                    },
                });
            }
            Ok(summaries)
        })
    }

    pub(super) fn read_board(&self, at: TrackerAt) -> Result<Board, RecordError> {
        self.read_place(at.workspace_id, Some(at.project_id), |transaction, _| {
            Ok(Board {
                tracker: board::find(transaction, at)?,
                sprints: sprint::of_tracker(transaction, at.id)?,
                tickets: ticket::of_tracker(transaction, at.id)?,
            })
        })
    }
}
