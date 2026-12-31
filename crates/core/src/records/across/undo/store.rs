use super::{Undoing, code, content, home, places, question, tracker};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Record, changes_of, undone_by};
use crate::records::places::place::Place;

impl Store {
    pub(super) fn undo_change(&self, workspace: Id, id: u32) -> Result<(), RecordError> {
        self.write(|transaction| {
            let changes = changes_of(transaction, workspace, id)?;
            if undone_by(transaction, id)?.is_some() {
                return Err(RecordError::ChangeUndone);
            }
            let at = Place::find(transaction, workspace, changes[0].project)
                .map_err(|_| RecordError::ChangeNotFound)?;
            let mut operation = at.begin(transaction, time::OffsetDateTime::now_utc())?;
            operation.undoes(id.into())?;
            // With sprints a tracker got its first one, which goes with the tracker, and stays when sprints are turned off.
            let tracker = (changes.iter()).position(|change| change.record == Record::Tracker);
            let changes = tracker.map_or(&changes[..], |at| &changes[at..=at]);
            for change in changes.iter().rev() {
                undo(&Undoing {
                    transaction,
                    operation: &operation,
                    at,
                    change,
                })?;
            }
            Ok(())
        })
    }
}

fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    match undoing.change.record {
        Record::Project => places::project::undo(undoing),
        Record::Folder => content::folder::undo(undoing),
        Record::Item => content::item::undo(undoing),
        Record::Link => content::link::undo(undoing),
        Record::Reminder => home::reminder::undo(undoing),
        Record::PinnedNote => home::pinned_note::undo(undoing),
        Record::Pin => home::pin::undo(undoing),
        Record::Question => question::undo(undoing),
        Record::ReviewComment => code::review::undo(undoing),
        Record::Tracker | Record::Column => tracker::board::undo(undoing),
        Record::Sprint => tracker::sprint::undo(undoing),
        Record::Ticket => tracker::ticket::undo(undoing),
        Record::Criterion => tracker::criterion::undo(undoing),
        Record::Comment => tracker::comment::undo(undoing),
        Record::Reference => tracker::link::undo_item(undoing),
        Record::PullRequest => tracker::link::undo_pull_request(undoing),
        _ => Err(RecordError::ChangeStays),
    }
}
