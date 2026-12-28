use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::sorting::deal_out;
use super::{Folder, MOST_FOLDERS};
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::content::order;
use crate::records::content::order::{Beside, place_for, push_back, rows_in, spot};
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record, Spot};
use crate::records::database::columns::Moment;
use crate::records::places::place::Place;

impl Store {
    pub(super) fn list_folders(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Folder>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            Ok(folders(transaction, at)?)
        })
    }

    pub(super) fn create_folder(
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
            check(transaction, at, parent)?;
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

    pub(super) fn change_folder(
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

    pub(super) fn move_folder(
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

    pub(super) fn delete_folder(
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

    pub(super) fn sort_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Option<Id>,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            check(transaction, at, id)?;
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
                    order::place(transaction, row.id, place)?;
                }
            }
            rows.sort_by_key(|row| row.place);
            at.begin(transaction, OffsetDateTime::now_utc())?
                .sorted(id, &before, &ids(&rows))
        })
    }
}

/// Gives a folder another name, which no other one beside it has.
pub(in crate::records) fn rename(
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
pub(in crate::records) fn put_folder(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    parent: Option<Id>,
    before: Option<Id>,
) -> Result<(), RecordError> {
    let all = folders(transaction, at)?;
    let folder = find(&all, id)?;
    check(transaction, at, parent)?;
    if is_within(&all, parent, id) {
        return Err(RecordError::FolderInItself);
    }
    check_name(&all, id, parent, &folder.name)?;
    if before != Some(id) {
        let place = place_for(transaction, at, parent, before)?;
        order::place(transaction, id, place)?;
    }
    order::put(transaction, id, parent)?;
    Ok(())
}

/// Deletes a folder. What was in it stands together where it was, in the order it had.
pub(in crate::records) fn delete(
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
    for ((number, row), place) in inside.iter().enumerate().zip(folder.place..) {
        order::put(transaction, row.id, parent)?;
        order::place(transaction, row.id, place)?;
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
pub(in crate::records) fn reorder(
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
        order::place(transaction, *id, place)?;
    }
    Ok(true)
}

/// Every folder of the place, the oldest first.
pub(in crate::records) fn folders(
    transaction: &Transaction<'_>,
    at: Place,
) -> rusqlite::Result<Vec<Folder>> {
    transaction
        .prepare_cached(
            "SELECT * FROM folders WHERE workspace_id = ?1 AND project_id IS ?2 ORDER BY number",
        )?
        .query_map(params![at.workspace, at.project], folder_of)?
        .collect()
}

/// Refuses a folder that is not there. The top level always is.
pub(in crate::records) fn check(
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

pub(in crate::records) fn find(folders: &[Folder], id: Id) -> Result<&Folder, RecordError> {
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
pub(in crate::records) fn check_name(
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

pub(in crate::records) fn insert(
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

/// Deletes every folder of a project. What the changes say of them goes with those of the project.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM folders WHERE project_id = ?1")?
        .execute([project])?;
    Ok(())
}
