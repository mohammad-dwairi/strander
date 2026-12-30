use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{MOST_PINNED_NOTES, PinnedNote, PinnedNoteDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::Moment;
use crate::records::people::who_writes;
use crate::records::places::place::Place;

/// The app of the author is with the people.
const PINNED_NOTES: &str =
    "SELECT pinned_notes.*, people.app FROM pinned_notes JOIN people ON people.id = author_id";

impl Store {
    pub(super) fn list_pinned_notes(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<PinnedNote>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            let mut all = transaction.prepare_cached(&format!(
                "{PINNED_NOTES} WHERE workspace_id = ?1 AND project_id IS ?2 ORDER BY pinned_notes.number DESC"
            ))?;
            let all = all.query_map(params![at.workspace, at.project], pinned_note_of)?;
            Ok(all.collect::<Result<_, _>>()?)
        })
    }

    pub(super) fn create_pinned_note(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        details: PinnedNoteDetails,
    ) -> Result<PinnedNote, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            if is_anywhere(transaction, id)? {
                // One of another place is never told of.
                return find(transaction, at, id);
            }
            let count: usize = transaction.query_row(
                "SELECT count(*) FROM pinned_notes WHERE workspace_id = ?1 AND project_id IS ?2",
                params![at.workspace, at.project],
                |row| row.get(0),
            )?;
            if count >= MOST_PINNED_NOTES {
                return Err(RecordError::TooManyPinnedNotes);
            }
            let now = OffsetDateTime::now_utc();
            let note = PinnedNote {
                id,
                revision: 1,
                details,
                author_id: who_writes(transaction, now)?,
                author_app: transaction.actor.app().cloned(),
                created_at: now,
                updated_at: now,
            };
            transaction.execute(
                "INSERT INTO pinned_notes
                 (id, workspace_id, project_id, revision, title, text, author_id, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)",
                params![
                    id,
                    at.workspace,
                    at.project,
                    note.revision,
                    note.details.title,
                    note.details.text,
                    note.author_id,
                    Moment(now)
                ],
            )?;
            let operation = at.begin(transaction, now)?;
            operation.created(Record::PinnedNote, id, &note)?;
            Ok(note)
        })
    }

    pub(super) fn change_pinned_note(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: PinnedNoteDetails,
    ) -> Result<PinnedNote, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            let before = find_at(transaction, at, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            save(transaction, &operation, before, details)
        })
    }

    pub(super) fn delete_pinned_note(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            find_at(transaction, at, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            delete(transaction, &operation, id)
        })
    }
}

/// Writes what a pinned note says from now on.
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    before: PinnedNote,
    details: PinnedNoteDetails,
) -> Result<PinnedNote, RecordError> {
    let after = PinnedNote {
        revision: before.revision + 1,
        details,
        updated_at: operation.at,
        ..before.clone()
    };
    transaction.execute(
        "UPDATE pinned_notes SET revision = ?2, title = ?3, text = ?4, updated_at = ?5 WHERE id = ?1",
        params![
            after.id,
            after.revision,
            after.details.title,
            after.details.text,
            Moment(after.updated_at)
        ],
    )?;
    operation.changed(Record::PinnedNote, after.id, &before, &after)?;
    Ok(after)
}

pub(in crate::records) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    transaction.execute("DELETE FROM pinned_notes WHERE id = ?1", [id])?;
    operation.deleted_for_good(Record::PinnedNote, id)
}

fn is_anywhere(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached("SELECT 1 FROM pinned_notes WHERE id = ?1")?
        .exists([id])
}

/// The pinned note `id` of that place.
pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> Result<PinnedNote, RecordError> {
    transaction
        .prepare_cached(&format!(
            "{PINNED_NOTES} WHERE pinned_notes.id = ?1 AND workspace_id = ?2 AND project_id IS ?3"
        ))?
        .query_row(params![id, at.workspace, at.project], pinned_note_of)
        .optional()?
        .ok_or(RecordError::PinnedNoteNotFound)
}

/// The same, when it is at `revision`.
fn find_at(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    revision: u32,
) -> Result<PinnedNote, RecordError> {
    let note = find(transaction, at, id)?;
    if note.revision == revision {
        Ok(note)
    } else {
        Err(RecordError::PinnedNoteChanged)
    }
}

fn pinned_note_of(row: &Row<'_>) -> rusqlite::Result<PinnedNote> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    Ok(PinnedNote {
        id: row.get("id")?,
        revision: row.get("revision")?,
        details: PinnedNoteDetails {
            title: row.get("title")?,
            text: row.get("text")?,
        },
        author_id: row.get("author_id")?,
        author_app: row.get("app")?,
        created_at,
        updated_at,
    })
}

/// Deletes every pinned note of a project. What the changes say of them goes with those of the project.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM pinned_notes WHERE project_id = ?1")?
        .execute([project])?;
    Ok(())
}
