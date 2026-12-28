//! The folders of a project or of a workspace itself, and the order of what is in them. The places of folders and items
//! are numbers of one row for the whole place, of which only the order counts.

use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::Store;
use super::changes::{Operation, Record, Spot};
use super::columns::{Moment, Word};
use super::items::{Place, kind_of};
use crate::records::{Folder, ItemKind, MOST_FOLDERS, RecordError};
use crate::values::{Id, Line};

impl Store {
    pub(in crate::records) fn list_folders(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Folder>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            Ok(folders(transaction, at)?)
        })
    }

    pub(in crate::records) fn create_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        parent: Option<Id>,
        name: Line<80>,
    ) -> Result<Folder, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            let others = folders(transaction, at)?;
            if let Some(folder) = others.iter().find(|folder| folder.id == id) {
                return Ok(folder.clone());
            }
            if is_anywhere(transaction, id)? {
                return Err(RecordError::FolderNotFound);
            }
            check_folder(transaction, at, parent)?;
            check_name(&others, id, parent, &name)?;
            if others.len() >= MOST_FOLDERS {
                return Err(RecordError::TooManyFolders);
            }
            let now = OffsetDateTime::now_utc();
            let folder = Folder {
                id,
                parent_id: parent,
                place: place_for(transaction, at, parent, None)?,
                revision: 1,
                name,
                created_at: now,
                updated_at: now,
            };
            insert(transaction, at, &folder)?;
            at.begin(transaction, now)?
                .created(Record::Folder, id, &folder)?;
            Ok(folder)
        })
    }

    pub(in crate::records) fn change_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        name: Line<80>,
    ) -> Result<Folder, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            let all = folders(transaction, at)?;
            let before = folder_at(&all, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = rename(transaction, &all, before, name, now)?;
            let operation = at.begin(transaction, now)?;
            operation.changed(Record::Folder, id, before, &after)?;
            Ok(after)
        })
    }

    pub(in crate::records) fn move_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        parent: Option<Id>,
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            find(&folders(transaction, at)?, id)?;
            let was = spot(transaction, at, id)?;
            put_folder(transaction, at, id, parent, before)?;
            let is = spot(transaction, at, id)?;
            at.begin(transaction, OffsetDateTime::now_utc())?
                .moved(Record::Folder, id, was, is)
        })
    }

    pub(in crate::records) fn delete_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            folder_at(&folders(transaction, at)?, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            delete(transaction, &operation, at, id)
        })
    }

    pub(in crate::records) fn move_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        folder: Option<Id>,
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            kind_of(transaction, at, id)?;
            let was = spot(transaction, at, id)?;
            put_item(transaction, at, id, folder, before)?;
            let is = spot(transaction, at, id)?;
            at.begin(transaction, OffsetDateTime::now_utc())?
                .moved(Record::Item, id, was, is)
        })
    }

    pub(in crate::records) fn sort_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Option<Id>,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            check_folder(transaction, at, id)?;
            let mut rows = rows_in(transaction, at, id)?;
            rows.retain(|row| !row.is_scratch);
            let ids = |rows: &[Beside]| rows.iter().map(|row| row.id).collect::<Vec<_>>();
            let before = ids(&rows);
            // Of two with one name the older one comes first.
            rows.sort_by_key(|row| row.number);
            let mut places: Vec<_> = rows.iter().map(|row| row.place).collect();
            deal_out(
                (rows.iter().zip(&mut places))
                    .map(|(row, place)| (row.record_is_item(), row.name.as_str(), place))
                    .collect(),
            );
            for (row, place) in rows.iter_mut().zip(places) {
                if row.place != place {
                    row.place = place;
                    transaction.execute(
                        match row.record {
                            Record::Folder => "UPDATE folders SET place = ?2 WHERE id = ?1",
                            _ => "UPDATE items SET place = ?2 WHERE id = ?1",
                        },
                        params![row.id, place],
                    )?;
                }
            }
            rows.sort_by_key(|row| row.place);
            at.begin(transaction, OffsetDateTime::now_utc())?
                .sorted(id, &before, &ids(&rows))
        })
    }
}

/// Gives a folder another name, which no other one beside it has.
pub(super) fn rename(
    transaction: &Transaction<'_>,
    all: &[Folder],
    before: &Folder,
    name: Line<80>,
    now: OffsetDateTime,
) -> Result<Folder, RecordError> {
    check_name(all, before.id, before.parent_id, &name)?;
    let after = Folder {
        revision: before.revision + 1,
        name,
        updated_at: now,
        ..before.clone()
    };
    transaction.execute(
        "UPDATE folders SET revision = ?2, name = ?3, updated_at = ?4 WHERE id = ?1",
        params![after.id, after.revision, after.name, Moment(now)],
    )?;
    Ok(after)
}

/// Puts a folder into another one, or at the top level, right before what `before` names or behind all.
pub(super) fn put_folder(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    parent: Option<Id>,
    before: Option<Id>,
) -> Result<(), RecordError> {
    let all = folders(transaction, at)?;
    let folder = find(&all, id)?;
    check_folder(transaction, at, parent)?;
    if is_within(&all, parent, id) {
        return Err(RecordError::FolderInItself);
    }
    check_name(&all, id, parent, &folder.name)?;
    if before != Some(id) {
        let place = place_for(transaction, at, parent, before)?;
        transaction.execute(
            "UPDATE folders SET place = ?2 WHERE id = ?1",
            params![id, place],
        )?;
    }
    transaction.execute(
        "UPDATE folders SET parent_id = ?2 WHERE id = ?1",
        params![id, parent],
    )?;
    Ok(())
}

/// The same for an item.
pub(super) fn put_item(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    folder: Option<Id>,
    before: Option<Id>,
) -> Result<(), RecordError> {
    let kind = kind_of(transaction, at, id)?;
    check_folder(transaction, at, folder)?;
    if folder.is_some() && kind == ItemKind::Scratch {
        return Err(RecordError::ScratchInFolder);
    }
    if before != Some(id) {
        let place = place_for(transaction, at, folder, before)?;
        transaction.execute(
            "UPDATE items SET place = ?2 WHERE id = ?1",
            params![id, place],
        )?;
    }
    transaction.execute(
        "UPDATE items SET folder_id = ?2 WHERE id = ?1",
        params![id, folder],
    )?;
    Ok(())
}

/// Deletes a folder. What was in it stands together where it was, in the order it had.
pub(super) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    at: Place,
    id: Id,
) -> Result<(), RecordError> {
    let all = folders(transaction, at)?;
    let folder = find(&all, id)?;
    let parent = folder.parent_id;
    let others: Vec<_> = (all.iter())
        .filter(|other| other.id != id)
        .cloned()
        .collect();
    for inner in others.iter().filter(|inner| inner.parent_id == Some(id)) {
        check_name(&others, inner.id, parent, &inner.name)?;
    }
    let after = spot(transaction, at, id)?.before_id;
    let inside = rows_in(transaction, at, Some(id))?;
    // What follows makes room.
    push_back(transaction, at, i64::from(folder.place) + 1, inside.len())?;
    for (number, row) in inside.iter().enumerate() {
        transaction.execute(
            match row.record {
                Record::Folder => "UPDATE folders SET parent_id = ?2, place = ?3 WHERE id = ?1",
                _ => "UPDATE items SET folder_id = ?2, place = ?3 WHERE id = ?1",
            },
            params![row.id, parent, i64::from(folder.place) + number as i64],
        )?;
        let next = inside.get(number + 1).map(|next| next.id);
        let was = Spot {
            folder_id: Some(id),
            before_id: next,
        };
        let is = Spot {
            folder_id: parent,
            before_id: next.or(after),
        };
        operation.moved(row.record, row.id, was, is)?;
    }
    transaction.execute("DELETE FROM folders WHERE id = ?1", [id])?;
    operation.deleted(Record::Folder, id, folder)
}

/// Gives what is in a folder the order `into`, when it still has the order `from`. The scratches have an order of their own.
pub(super) fn reorder(
    transaction: &Transaction<'_>,
    at: Place,
    parent: Option<Id>,
    from: &[Id],
    into: &[Id],
) -> Result<bool, RecordError> {
    let mut rows = rows_in(transaction, at, parent)?;
    rows.retain(|row| !row.is_scratch);
    if !rows.iter().map(|row| &row.id).eq(from) || from.len() != into.len() {
        return Ok(false);
    }
    for (id, place) in into.iter().zip(rows.iter().map(|row| row.place)) {
        for statement in [
            "UPDATE folders SET place = ?2 WHERE id = ?1",
            "UPDATE items SET place = ?2 WHERE id = ?1",
        ] {
            transaction.execute(statement, params![id, place])?;
        }
    }
    Ok(true)
}

/// A folder or an item as one of what stands in a folder, or at the top level.
struct Beside {
    record: Record,
    id: Id,
    place: u32,
    name: String,
    is_scratch: bool,
    /// Which of its kind it was made as.
    number: i64,
}

impl Beside {
    fn record_is_item(&self) -> bool {
        matches!(self.record, Record::Item)
    }
}

/// What is in `parent`, or at the top level without one, in its order.
fn rows_in(
    transaction: &Transaction<'_>,
    at: Place,
    parent: Option<Id>,
) -> rusqlite::Result<Vec<Beside>> {
    transaction
        .prepare_cached(
            "SELECT 0, id, place, name, NULL, number FROM folders
             WHERE workspace_id = ?1 AND project_id IS ?2 AND parent_id IS ?3
             UNION ALL
             SELECT 1, id, place, title, kind, number FROM items
             WHERE workspace_id = ?1 AND project_id IS ?2 AND folder_id IS ?3
             ORDER BY 3",
        )?
        .query_map(params![at.workspace, at.project, parent], |row| {
            let kind: Option<Word<ItemKind>> = row.get(4)?;
            Ok(Beside {
                record: match row.get(0)? {
                    false => Record::Folder,
                    true => Record::Item,
                },
                id: row.get(1)?,
                place: row.get(2)?,
                name: row.get(3)?,
                is_scratch: matches!(kind, Some(Word(ItemKind::Scratch))),
                number: row.get(5)?,
            })
        })?
        .collect()
}

/// Where the folder or the item `id` is, which must be there.
pub(super) fn spot(transaction: &Transaction<'_>, at: Place, id: Id) -> Result<Spot, RecordError> {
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
pub(super) fn place_for(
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
fn push_back(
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

/// Every folder of the place, the oldest first.
pub(super) fn folders(transaction: &Transaction<'_>, at: Place) -> rusqlite::Result<Vec<Folder>> {
    transaction
        .prepare_cached(
            "SELECT * FROM folders WHERE workspace_id = ?1 AND project_id IS ?2 ORDER BY number",
        )?
        .query_map(params![at.workspace, at.project], folder_of)?
        .collect()
}

/// Refuses a folder that is not there. The top level always is.
pub(super) fn check_folder(
    transaction: &Transaction<'_>,
    at: Place,
    id: Option<Id>,
) -> Result<(), RecordError> {
    let Some(id) = id else { return Ok(()) };
    transaction
        .prepare_cached(
            "SELECT 1 FROM folders WHERE id = ?1 AND workspace_id = ?2 AND project_id IS ?3",
        )?
        .query_row(params![id, at.workspace, at.project], |_| Ok(()))
        .optional()?
        .ok_or(RecordError::FolderNotFound)
}

fn is_anywhere(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached("SELECT 1 FROM folders WHERE id = ?1")?
        .exists([id])
}

pub(super) fn find(folders: &[Folder], id: Id) -> Result<&Folder, RecordError> {
    (folders.iter())
        .find(|folder| folder.id == id)
        .ok_or(RecordError::FolderNotFound)
}

/// The folder `id`, when it is at `revision`.
fn folder_at(folders: &[Folder], id: Id, revision: u32) -> Result<&Folder, RecordError> {
    let folder = find(folders, id)?;
    if folder.revision == revision {
        Ok(folder)
    } else {
        Err(RecordError::FolderChanged)
    }
}

/// Refuses `name` for the folder `id` in `parent` when another one there has it, in capitals or not.
pub(super) fn check_name(
    folders: &[Folder],
    id: Id,
    parent: Option<Id>,
    name: &Line<80>,
) -> Result<(), RecordError> {
    let name = name.as_str().to_lowercase();
    let is_taken = (folders.iter()).any(|other| {
        other.id != id && other.parent_id == parent && other.name.as_str().to_lowercase() == name
    });
    if is_taken {
        Err(RecordError::FolderNameTaken)
    } else {
        Ok(())
    }
}

/// Whether `inner` is the folder `outer`, or is in it at any depth.
fn is_within(folders: &[Folder], inner: Option<Id>, outer: Id) -> bool {
    let mut at = inner;
    while let Some(id) = at {
        if id == outer {
            return true;
        }
        at = (folders.iter())
            .find(|folder| folder.id == id)
            .and_then(|folder| folder.parent_id);
    }
    false
}

pub(super) fn insert(
    transaction: &Transaction<'_>,
    at: Place,
    folder: &Folder,
) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO folders
         (id, workspace_id, project_id, parent_id, place, revision, name, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            folder.id,
            at.workspace,
            at.project,
            folder.parent_id,
            folder.place,
            folder.revision,
            folder.name,
            Moment(folder.created_at),
            Moment(folder.updated_at)
        ],
    )?;
    Ok(())
}

fn folder_of(row: &Row<'_>) -> rusqlite::Result<Folder> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    Ok(Folder {
        id: row.get("id")?,
        parent_id: row.get("parent_id")?,
        place: row.get("place")?,
        revision: row.get("revision")?,
        name: row.get("name")?,
        created_at,
        updated_at,
    })
}

/// Deals out the places of some rows among them again, by name and the folders first. Each row says whether it is an
/// item, its name and its place.
pub(super) fn deal_out(mut rows: Vec<(bool, &str, &mut u32)>) {
    let mut places: Vec<_> = rows.iter().map(|(.., place)| **place).collect();
    places.sort_unstable();
    rows.sort_by_cached_key(|(is_item, name, _)| (*is_item, natural(name)));
    for ((.., place), sorted) in rows.into_iter().zip(places) {
        *place = sorted;
    }
}

/// A part of a name as people order it: a number by its size, and words without regard to capitals.
#[derive(PartialEq, Eq, PartialOrd, Ord)]
enum Part {
    /// How many digits it has without its first zeros, and these digits.
    Number(usize, String),
    Words(String),
}

/// What a name is ordered by, so that "scratch10" comes after "scratch9".
fn natural(name: &str) -> Vec<Part> {
    let name = name.to_lowercase();
    let is_digit = |letter: char| letter.is_ascii_digit();
    let mut parts = Vec::new();
    let mut rest = name.as_str();
    while !rest.is_empty() {
        let is_number = rest.starts_with(is_digit);
        let end = rest.find(|letter| is_digit(letter) != is_number);
        let (part, after) = rest.split_at(end.unwrap_or(rest.len()));
        parts.push(if is_number {
            let digits = part.trim_start_matches('0');
            Part::Number(digits.len(), digits.into())
        } else {
            Part::Words(part.into())
        });
        rest = after;
    }
    parts
}
