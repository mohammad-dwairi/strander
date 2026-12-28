//! Where the folders and the items of a place stand: in which folder, and in which order. Both have one row of places, so what
//! says where one stands is written here alone, for both.

use rusqlite::{Transaction, params};

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::changes::{Record, Spot};
use crate::records::places::place::Place;

/// A folder or an item as one of what stands in a folder, or at the top level.
pub(super) struct Beside {
    pub(super) record: Record,
    pub(super) id: Id,
    pub(super) place: u32,
    pub(super) name: String,
    pub(super) is_scratch: bool,
    /// Which of its kind it was made as.
    pub(super) number: i64,
}

impl Beside {
    pub(super) fn record_is_item(&self) -> bool {
        matches!(self.record, Record::Item)
    }
}

/// What is in `parent`, or at the top level without one, in its order.
pub(super) fn rows_in(
    transaction: &Transaction<'_>,
    at: Place,
    parent: Option<Id>,
) -> rusqlite::Result<Vec<Beside>> {
    transaction
        .prepare_cached(
            "SELECT 0, id, place, name, 0, number FROM folders
             WHERE workspace_id = ?1 AND project_id IS ?2 AND parent_id IS ?3
             UNION ALL
             SELECT 1, id, place, title, kind = 'scratch', number FROM items
             WHERE workspace_id = ?1 AND project_id IS ?2 AND folder_id IS ?3
             ORDER BY 3",
        )?
        .query_map(params![at.workspace, at.project, parent], |row| {
            Ok(Beside {
                record: match row.get(0)? {
                    false => Record::Folder,
                    true => Record::Item,
                },
                id: row.get(1)?,
                place: row.get(2)?,
                name: row.get(3)?,
                is_scratch: row.get(4)?,
                number: row.get(5)?,
            })
        })?
        .collect()
}

/// Where the folder or the item `id` is, which must be there.
pub(in crate::records) fn spot(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> Result<Spot, RecordError> {
    let folder_id: Option<Id> = transaction
        .prepare_cached(
            "SELECT parent_id FROM folders WHERE id = ?1
             UNION ALL SELECT folder_id FROM items WHERE id = ?1",
        )?
        .query_row([id], |row| row.get(0))?;
    let rows = rows_in(transaction, at, folder_id)?;
    let next = rows.iter().skip_while(|row| row.id != id).nth(1);
    Ok(Spot {
        folder_id,
        before_id: next.map(|row| row.id),
    })
}

/// The place for what comes into `parent`: right before `before`, for which all that follows makes room, or after
/// everything when nothing of that id is there.
pub(in crate::records) fn place_for(
    transaction: &Transaction<'_>,
    at: Place,
    parent: Option<Id>,
    before: Option<Id>,
) -> Result<u32, RecordError> {
    let found = match before {
        Some(before) => (rows_in(transaction, at, parent)?.iter())
            .find(|row| row.id == before)
            .map(|row| row.place),
        None => None,
    };
    if let Some(found) = found {
        push_back(transaction, at, found.into(), 1)?;
        return Ok(found);
    }
    let last: u32 = transaction
        .prepare_cached(
            "SELECT coalesce(max(place), 0) FROM (
               SELECT place FROM folders WHERE workspace_id = ?1 AND project_id IS ?2
               UNION ALL SELECT place FROM items WHERE workspace_id = ?1 AND project_id IS ?2)",
        )?
        .query_row(params![at.workspace, at.project], |row| row.get(0))?;
    Ok(last.saturating_add(1))
}

/// Moves everything from the place `from` on back by `room`.
pub(super) fn push_back(
    transaction: &Transaction<'_>,
    at: Place,
    from: i64,
    room: usize,
) -> rusqlite::Result<()> {
    for statement in [
        "UPDATE folders SET place = place + ?4
         WHERE workspace_id = ?1 AND project_id IS ?2 AND place >= ?3",
        "UPDATE items SET place = place + ?4
         WHERE workspace_id = ?1 AND project_id IS ?2 AND place >= ?3",
    ] {
        transaction.execute(statement, params![at.workspace, at.project, from, room])?;
    }
    Ok(())
}

/// Gives a folder or an item its place in the folder that it is in.
pub(in crate::records) fn place(
    transaction: &Transaction<'_>,
    id: Id,
    place: u32,
) -> rusqlite::Result<()> {
    for statement in [
        "UPDATE folders SET place = ?2 WHERE id = ?1",
        "UPDATE items SET place = ?2 WHERE id = ?1",
    ] {
        transaction
            .prepare_cached(statement)?
            .execute(params![id, place])?;
    }
    Ok(())
}

/// Puts a folder or an item into the folder `parent`, or at the top level, and leaves its place as it is.
pub(in crate::records) fn put(
    transaction: &Transaction<'_>,
    id: Id,
    parent: Option<Id>,
) -> rusqlite::Result<()> {
    for statement in [
        "UPDATE folders SET parent_id = ?2 WHERE id = ?1",
        "UPDATE items SET folder_id = ?2 WHERE id = ?1",
    ] {
        transaction
            .prepare_cached(statement)?
            .execute(params![id, parent])?;
    }
    Ok(())
}

/// Brings a folder or an item to another project or workspace, where it stands at `place`.
pub(in crate::records) fn bring(
    transaction: &Transaction<'_>,
    into: Place,
    id: Id,
    place: u32,
) -> rusqlite::Result<()> {
    for statement in [
        "UPDATE folders SET workspace_id = ?2, project_id = ?3, place = ?4 WHERE id = ?1",
        "UPDATE items SET workspace_id = ?2, project_id = ?3, place = ?4 WHERE id = ?1",
    ] {
        transaction.prepare_cached(statement)?.execute(params![
            id,
            into.workspace,
            into.project,
            place
        ])?;
    }
    Ok(())
}
