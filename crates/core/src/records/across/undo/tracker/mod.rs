//! Of the trackers.

pub(super) mod board;
pub(super) mod comment;
pub(super) mod criterion;
pub(super) mod link;
pub(super) mod sprint;
pub(super) mod ticket;

use super::Undoing;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::tracker::board::{Tracker, TrackerAt};
use crate::records::tracker::{board as trackers, ticket as tickets};

impl Undoing<'_> {
    /// Whether the change still says what it left. One that deleted something does not, nor does any change of what was deleted
    /// since. So it stays, whatever else is gone, and this is asked before anything is looked up.
    fn check_says_something(&self) -> Result<(), RecordError> {
        match self.change.after {
            Some(_) => Ok(()),
            None => Err(RecordError::ChangeStays),
        }
    }

    /// The tracker `id` of the project in which something is taken back.
    fn tracker(&self, id: Option<Id>) -> Result<Tracker, RecordError> {
        let at = TrackerAt {
            workspace_id: self.at.workspace,
            project_id: self.at.project.ok_or(RecordError::ProjectNotFound)?,
            id: id.ok_or(RecordError::TrackerNotFound)?,
        };
        trackers::find(self.transaction, at)
    }

    /// Notes that something in the ticket was changed.
    fn touch(&self, ticket: Id) -> Result<(), RecordError> {
        let tracker = tickets::tracker_of(self.transaction, ticket)?;
        tickets::touch(self.transaction, tracker, ticket, self.operation.at)?;
        Ok(())
    }
}
