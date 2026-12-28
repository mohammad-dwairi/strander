//! The links between two items, which have no direction. Each is kept once, with the lower id first.

use rusqlite::{Transaction, params};

use crate::foundation::values::Id;
use crate::records::database::columns::Json;
use crate::records::places::place::Place;

pub(super) fn linked_to(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<Vec<Id>> {
    transaction
        .prepare_cached(
            "SELECT iif(one = ?1, other, one) FROM links WHERE one = ?1 OR other = ?1
             ORDER BY number",
        )?
        .query_map([id], |row| row.get(0))?
        .collect()
}

/// Links two items that are there, and tells whether they were not linked before.
pub(in crate::records) fn insert(
    transaction: &Transaction<'_>,
    one: Id,
    other: Id,
) -> rusqlite::Result<bool> {
    let inserted = transaction.execute(
        "INSERT INTO links (one, other) VALUES (?1, ?2) ON CONFLICT (one, other) DO NOTHING",
        params![one.min(other), one.max(other)],
    )?;
    Ok(inserted > 0)
}

/// Takes the link between two items away, and tells whether there was one.
pub(in crate::records) fn remove(
    transaction: &Transaction<'_>,
    one: Id,
    other: Id,
) -> rusqlite::Result<bool> {
    let removed = transaction.execute(
        "DELETE FROM links WHERE one = ?1 AND other = ?2",
        [one.min(other), one.max(other)],
    )?;
    Ok(removed > 0)
}

/// Takes every link of an item away.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    item: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM links WHERE one = ?1 OR other = ?1")?
        .execute([item])?;
    Ok(())
}

/// Takes the links away that lead from one of `ids` to an item that is not among them.
pub(in crate::records) fn remove_out_of(
    transaction: &Transaction<'_>,
    ids: &[Id],
) -> rusqlite::Result<()> {
    transaction.execute(
        "DELETE FROM links WHERE (one IN (SELECT value FROM json_each(?1)))
           <> (other IN (SELECT value FROM json_each(?1)))",
        [Json(ids)],
    )?;
    Ok(())
}

/// The links between the items of a place, the oldest first.
pub(super) fn of_place(
    transaction: &Transaction<'_>,
    at: Place,
) -> rusqlite::Result<Vec<(Id, Id)>> {
    transaction
        .prepare_cached(
            "SELECT one, other FROM links JOIN items ON items.id = one
             WHERE workspace_id = ?1 AND project_id IS ?2 ORDER BY links.number",
        )?
        .query_map(params![at.workspace, at.project], |row| {
            Ok((row.get(0)?, row.get(1)?))
        })?
        .collect()
}
