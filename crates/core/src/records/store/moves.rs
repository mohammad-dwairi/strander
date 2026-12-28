//! Moves an item or a folder out of its place into another one: into another project, or into another workspace.

use rusqlite::{Transaction, params};
use serde_json::json;
use time::OffsetDateTime;

use super::Store;
use super::changes::{FarSpot, Record, value};
use super::columns::Json;
use super::folders::{self, check_folder, check_name, folders, place_for};
use super::items::{Place, find};
use super::projects::{check_personal, note_saved};
use crate::records::{Destination, MOST_FOLDERS, MOST_ITEMS, RecordError};
use crate::values::Id;

impl Store {
    pub(in crate::records) fn move_elsewhere(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        to: Destination,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, from| {
            let into = Place::find(transaction, to.workspace_id, to.project_id)?;
            if into == from {
                return Err(RecordError::AlreadyThere);
            }
            check_folder(transaction, into, to.folder_id)?;
            let item = find(transaction, from, id)?;
            let (record, was_in) = match &item {
                Some(item) => {
                    let is_personal = check_personal(transaction, into.workspace).is_ok();
                    if !(item.details.content.kind()).is_in(into.project, is_personal) {
                        return Err(RecordError::ItemElsewhere);
                    }
                    (Record::Item, item.folder_id)
                }
                None => {
                    let all = folders(transaction, from)?;
                    let folder = folders::find(&all, id).map_err(|_| RecordError::ItemNotFound)?;
                    let there = folders(transaction, into)?;
                    check_name(&there, id, to.folder_id, &folder.name)?;
                    (Record::Folder, folder.parent_id)
                }
            };
            let moved = with_all_in_it(transaction, id)?;
            check_room(transaction, into, &moved)?;

            let first = place_for(transaction, into, to.folder_id, None)?;
            for (place, (_, moved)) in (first..).zip(&moved) {
                for statement in [
                    "UPDATE folders SET workspace_id = ?2, project_id = ?3, place = ?4 WHERE id = ?1",
                    "UPDATE items SET workspace_id = ?2, project_id = ?3, place = ?4 WHERE id = ?1",
                ] {
                    transaction
                        .execute(statement, params![moved, into.workspace, into.project, place])?;
                }
            }
            transaction.execute(
                match record {
                    Record::Item => "UPDATE items SET folder_id = ?2 WHERE id = ?1",
                    _ => "UPDATE folders SET parent_id = ?2 WHERE id = ?1",
                },
                params![id, to.folder_id],
            )?;
            let ids: Vec<_> = moved.iter().map(|(_, id)| *id).collect();
            leave(transaction, from, into, &ids)?;

            let now = OffsetDateTime::now_utc();
            note_saved(transaction, from.workspace, now)?;
            let spot = |at: Place, folder_id| FarSpot {
                workspace_id: at.workspace,
                project_id: at.project,
                folder_id,
            };
            into.begin(transaction, now)?.moved(
                record,
                id,
                spot(from, was_in),
                spot(into, to.folder_id),
            )
        })
    }
}

/// The item or the folder `id` with all that is in it at any depth, in the order that these have. Each says whether it is a
/// folder.
fn with_all_in_it(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<Vec<(bool, Id)>> {
    transaction
        .prepare_cached(
            "WITH RECURSIVE inside (id) AS (SELECT id FROM folders WHERE id = ?1
               UNION SELECT folders.id FROM folders JOIN inside ON parent_id = inside.id)
             SELECT 1, id, place FROM folders WHERE id IN (SELECT id FROM inside)
             UNION ALL SELECT 0, id, place FROM items
             WHERE id = ?1 OR folder_id IN (SELECT id FROM inside)
             ORDER BY 3",
        )?
        .query_map([id], |row| Ok((row.get(0)?, row.get(1)?)))?
        .collect()
}

fn check_room(
    transaction: &Transaction<'_>,
    into: Place,
    moved: &[(bool, Id)],
) -> Result<(), RecordError> {
    let folders = moved.iter().filter(|(is_folder, _)| *is_folder).count();
    for (table, coming, most, full) in [
        (
            "folders",
            folders,
            MOST_FOLDERS,
            RecordError::TooManyFolders,
        ),
        (
            "items",
            moved.len() - folders,
            MOST_ITEMS,
            RecordError::TooManyItems,
        ),
    ] {
        let there: usize = transaction.query_row(
            &format!("SELECT count(*) FROM {table} WHERE workspace_id = ?1 AND project_id IS ?2"),
            params![into.workspace, into.project],
            |row| row.get(0),
        )?;
        if coming > 0 && there + coming > most {
            return Err(full);
        }
    }
    Ok(())
}

/// Takes away what holds within one place alone, the links and the pins, and lets what was done to these records follow them, so
/// that nobody who has only the old place is told of them any more.
fn leave(
    transaction: &Transaction<'_>,
    from: Place,
    into: Place,
    ids: &[Id],
) -> Result<(), RecordError> {
    let moved = Json(value(&json!(ids))?);
    transaction.execute(
        "DELETE FROM links WHERE (one IN (SELECT value FROM json_each(?1)))
           <> (other IN (SELECT value FROM json_each(?1)))",
        [&moved],
    )?;
    transaction.execute(
        "DELETE FROM ticket_links WHERE item_id IN (SELECT value FROM json_each(?1))",
        [&moved],
    )?;
    transaction.execute(
        "DELETE FROM pins WHERE item_id IN (SELECT value FROM json_each(?1)) AND (?2 OR NOT is_on_home)",
        params![moved, from.workspace != into.workspace],
    )?;
    let done: Vec<i64> = transaction
        .prepare(
            "SELECT DISTINCT operation_id FROM changes
             WHERE record_id IN (SELECT value FROM json_each(?1))
             AND NOT EXISTS (SELECT 1 FROM changes other WHERE other.operation_id = changes.operation_id
               AND (other.record_id IS NULL OR other.record_id NOT IN (SELECT value FROM json_each(?1))))",
        )?
        .query_map([&moved], |row| row.get(0))?
        .collect::<Result<_, _>>()?;
    for operation in done {
        transaction.execute(
            "UPDATE operations SET workspace_id = ?2 WHERE id = ?1",
            params![operation, into.workspace],
        )?;
        transaction.execute(
            "UPDATE changes SET project_id = ?2 WHERE operation_id = ?1",
            params![operation, into.project],
        )?;
    }
    Ok(())
}
