use rusqlite::Transaction;
use time::OffsetDateTime;

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::Record;
use crate::records::tracker::board::{ColumnMeaning, TrackerAt};
use crate::records::tracker::sprint::{
    MOST_SPRINTS, Sprint, SprintDetails, SprintResult, SprintState,
};
use crate::records::tracker::{sprint, ticket};

impl Store {
    pub(super) fn create_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let sprints = sprint::of_tracker(transaction, at.id)?;
            if let Some(sprint) = sprints.iter().find(|sprint| sprint.id == id) {
                return Ok(sprint.clone());
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM sprints WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::SprintNotFound);
            }
            if sprints.len() >= MOST_SPRINTS {
                return Err(RecordError::TooManySprints);
            }
            let sprint = sprint::create(transaction, at.id, id, details)?;
            place
                .begin(transaction, OffsetDateTime::now_utc())?
                .created(Record::Sprint, id, &sprint)?;
            Ok(sprint)
        })
    }

    pub(super) fn change_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.write_sprint(at, id, revision, |_, before| {
            Ok(Sprint {
                details,
                ..before.clone()
            })
        })
    }

    pub(super) fn start_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.write_sprint(at, id, revision, |transaction, before| {
            if before.state != SprintState::Planned {
                return Err(RecordError::SprintStarted);
            }
            let is_running = |sprint: &Sprint| sprint.state == SprintState::Running;
            if sprint::of_tracker(transaction, at.id)?
                .iter()
                .any(is_running)
            {
                return Err(RecordError::SprintRunning);
            }
            Ok(Sprint {
                details,
                state: SprintState::Running,
                ..before.clone()
            })
        })
    }

    pub(super) fn finish_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        next: Option<Id>,
    ) -> Result<Sprint, RecordError> {
        self.write_tracker(at, |transaction, place, tracker| {
            let before = sprint::find(transaction, at.id, id)?;
            if before.state != SprintState::Running {
                return Err(RecordError::SprintNotRunning);
            }
            if let Some(next) = next
                && sprint::find(transaction, at.id, next)?.state != SprintState::Planned
            {
                return Err(RecordError::SprintStarted);
            }
            let is_done = |column: Id| {
                let column = tracker.columns.iter().find(|one| one.id == column);
                column.is_some_and(|column| column.meaning == ColumnMeaning::Done)
            };
            let now = OffsetDateTime::now_utc();
            let operation = place.begin(transaction, now)?.of_several();
            let mut result = SprintResult {
                tickets: 0,
                tickets_done: 0,
                points: 0,
                points_done: 0,
            };
            for ticket in ticket::of_sprint(transaction, at.id, id)? {
                let points = (ticket.points)
                    .map_or(0, |points| u32::try_from(points.get()).unwrap_or_default());
                result.tickets += 1;
                result.points += points;
                if is_done(ticket.column_id) {
                    result.tickets_done += 1;
                    result.points_done += points;
                } else {
                    ticket::put_into_sprint(transaction, &operation, at.id, ticket.id, next, now)?;
                }
            }
            let after = Sprint {
                revision: before.revision + 1,
                state: SprintState::Finished,
                result: Some(result),
                ..before.clone()
            };
            sprint::save(transaction, &after)?;
            operation.changed(Record::Sprint, id, &before, &after)?;
            Ok(after)
        })
    }

    pub(super) fn delete_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let sprint = sprint::find(transaction, at.id, id)?;
            if sprint.revision != revision {
                return Err(RecordError::SprintChanged);
            }
            if sprint.state != SprintState::Planned {
                return Err(RecordError::SprintStarted);
            }
            let now = OffsetDateTime::now_utc();
            let operation = place.begin(transaction, now)?.of_several();
            for ticket in ticket::of_sprint(transaction, at.id, id)? {
                ticket::put_into_sprint(transaction, &operation, at.id, ticket.id, None, now)?;
            }
            sprint::remove(transaction, id)?;
            operation.deleted_for_good(Record::Sprint, id)
        })
    }

    /// Changes the sprint `id`, when it still is at `revision`, to what `work` makes of it.
    fn write_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        work: impl FnOnce(&Transaction<'_>, &Sprint) -> Result<Sprint, RecordError>,
    ) -> Result<Sprint, RecordError> {
        self.write_tracker(at, |transaction, place, _| {
            let before = sprint::find(transaction, at.id, id)?;
            if before.revision != revision {
                return Err(RecordError::SprintChanged);
            }
            let after = Sprint {
                revision: revision + 1,
                ..work(transaction, &before)?
            };
            sprint::save(transaction, &after)?;
            place
                .begin(transaction, OffsetDateTime::now_utc())?
                .changed(Record::Sprint, id, &before, &after)?;
            Ok(after)
        })
    }
}
