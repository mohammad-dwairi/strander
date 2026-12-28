//! The items of each project and of each workspace itself, and the links between them.

use std::collections::HashMap;

use rusqlite::{OptionalExtension, Row, Transaction, params};
use serde_json::Value;
use time::OffsetDateTime;

use super::changes::{Operation, Record};
use super::columns::{Json, Moment, Word};
use super::folders::{check_folder, place_for};
use super::projects::{check_personal, check_workspace, find_project, note_saved};
use super::{Store, Writing};
use crate::records::{
    Item, ItemDetails, ItemKind, ItemSummary, MOST_ITEMS, RecentItem, RecordError,
};
use crate::values::Id;

/// Where items and folders are: a project, or a workspace itself without one.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) struct Place {
    pub(super) workspace: Id,
    pub(super) project: Option<Id>,
}

/// What a list says of an item, so all but what is written in it.
const SUMMARY: &str = "id, project_id, folder_id, place, kind, title, revision, updated_at";

impl Store {
    pub(in crate::records) fn list_recent_items(
        &self,
        workspace: Id,
        most: usize,
    ) -> Result<Vec<RecentItem>, RecordError> {
        self.read(|transaction| {
            check_workspace(transaction, workspace)?;
            let mut recent: Vec<_> = transaction
                .prepare_cached(&format!(
                    "SELECT {SUMMARY} FROM items WHERE workspace_id = ?1
                     ORDER BY updated_at DESC, number DESC LIMIT ?2"
                ))?
                .query_map(params![workspace, most], |row| {
                    Ok(RecentItem {
                        project_id: row.get("project_id")?,
                        item: summary_of(row)?,
                    })
                })?
                .collect::<Result<_, _>>()?;
            for RecentItem { item, .. } in &mut recent {
                item.linked = linked_to(transaction, item.id)?;
            }
            Ok(recent)
        })
    }

    pub(in crate::records) fn list_items(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<ItemSummary>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            let mut linked: HashMap<Id, Vec<Id>> = HashMap::new();
            let mut links = transaction.prepare_cached(
                "SELECT one, other FROM links JOIN items ON items.id = one
                 WHERE workspace_id = ?1 AND project_id IS ?2 ORDER BY links.number",
            )?;
            let pairs = links.query_map(params![at.workspace, at.project], |row| {
                Ok((row.get(0)?, row.get(1)?))
            })?;
            for pair in pairs {
                let (one, other) = pair?;
                linked.entry(one).or_default().push(other);
                linked.entry(other).or_default().push(one);
            }
            let mut items: Vec<_> = transaction
                .prepare_cached(&format!(
                    "SELECT {SUMMARY} FROM items
                     WHERE workspace_id = ?1 AND project_id IS ?2 ORDER BY number"
                ))?
                .query_map(params![at.workspace, at.project], summary_of)?
                .collect::<Result<_, _>>()?;
            for item in &mut items {
                item.linked = linked.remove(&item.id).unwrap_or_default();
            }
            Ok(items)
        })
    }

    pub(in crate::records) fn read_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
    ) -> Result<Item, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            find(transaction, at, id)?.ok_or(RecordError::ItemNotFound)
        })
    }

    pub(in crate::records) fn create_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        folder: Option<Id>,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            if let Some(item) = find(transaction, at, id)? {
                return Ok(item);
            }
            if is_anywhere(transaction, id)? {
                return Err(RecordError::ItemNotFound);
            }
            let kind = details.content.kind();
            let is_personal = check_personal(transaction, workspace).is_ok();
            if !kind.is_in(project, is_personal) {
                return Err(RecordError::ItemElsewhere);
            }
            if folder.is_some() && kind == ItemKind::Scratch {
                return Err(RecordError::ScratchInFolder);
            }
            check_folder(transaction, at, folder)?;
            let count: usize = transaction.query_row(
                "SELECT count(*) FROM items WHERE workspace_id = ?1 AND project_id IS ?2",
                params![at.workspace, at.project],
                |row| row.get(0),
            )?;
            if count >= MOST_ITEMS {
                return Err(RecordError::TooManyItems);
            }
            let now = OffsetDateTime::now_utc();
            let item = Item {
                id,
                project_id: project,
                folder_id: folder,
                place: place_for(transaction, at, folder, None)?,
                revision: 1,
                format: details.content.format(),
                details,
                created_at: now,
                updated_at: now,
            };
            insert(transaction, workspace, &item)?;
            at.begin(transaction, now)?
                .created(Record::Item, id, &kept(&item)?)?;
            Ok(item)
        })
    }

    pub(in crate::records) fn change_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            let before = item_at(transaction, at, id, revision)?;
            if before.details.content.kind() != details.content.kind() {
                return Err(RecordError::ItemOfOtherKind);
            }
            let now = OffsetDateTime::now_utc();
            save(transaction, &at.begin(transaction, now)?, before, details)
        })
    }

    pub(in crate::records) fn delete_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            item_at(transaction, at, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            delete(transaction, &operation, id)
        })
    }

    pub(in crate::records) fn link_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            if one == other {
                return Err(RecordError::LinkToItself);
            }
            for id in [one, other] {
                kind_of(transaction, at, id)?;
            }
            if insert_link(transaction, one, other)? {
                let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
                operation.linked(one.min(other), one.max(other), true)?;
            }
            Ok(())
        })
    }

    pub(in crate::records) fn unlink_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            let (one, other) = (one.min(other), one.max(other));
            // Both items of a link are in one place.
            let deleted = transaction.execute(
                "DELETE FROM links WHERE one = ?1 AND other = ?2 AND one IN
                 (SELECT id FROM items WHERE workspace_id = ?3 AND project_id IS ?4)",
                params![one, other, at.workspace, at.project],
            )?;
            if deleted > 0 {
                let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
                operation.linked(one, other, false)?;
            }
            Ok(())
        })
    }

    /// Gives `work` a project that must exist, or the workspace itself.
    pub(super) fn read_place<T>(
        &self,
        workspace: Id,
        project: Option<Id>,
        work: impl FnOnce(&Transaction<'_>, Place) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.read(|transaction| work(transaction, Place::find(transaction, workspace, project)?))
    }

    /// The same for work that changes what is there.
    pub(super) fn write_place<T>(
        &self,
        workspace: Id,
        project: Option<Id>,
        work: impl FnOnce(&Writing<'_>, Place) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.write(|transaction| work(transaction, Place::find(transaction, workspace, project)?))
    }
}

impl Place {
    pub(super) fn find(
        transaction: &Transaction<'_>,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Self, RecordError> {
        check_workspace(transaction, workspace)?;
        if let Some(id) = project {
            find_project(transaction, id)?
                .filter(|project| project.workspace_id == workspace)
                .ok_or(RecordError::ProjectNotFound)?;
        }
        Ok(Self { workspace, project })
    }

    /// Begins an operation that saves something here.
    pub(super) fn begin<'t>(
        self,
        transaction: &'t Writing<'t>,
        now: OffsetDateTime,
    ) -> Result<Operation<'t>, RecordError> {
        note_saved(transaction, self.workspace, now)?;
        Operation::begin(transaction, self.workspace, self.project, now)
    }
}

/// Writes what an item says from now on.
pub(super) fn save(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    before: Item,
    details: ItemDetails,
) -> Result<Item, RecordError> {
    let after = Item {
        revision: before.revision + 1,
        format: details.content.format(),
        details,
        updated_at: operation.at,
        ..before.clone()
    };
    transaction.execute(
        "UPDATE items SET revision = ?2, title = ?3, content = ?4, updated_at = ?5 WHERE id = ?1",
        params![
            after.id,
            after.revision,
            after.details.title,
            Json(&after.details.content),
            Moment(after.updated_at)
        ],
    )?;
    operation.changed(Record::Item, after.id, &kept(&before)?, &kept(&after)?)?;
    Ok(after)
}

/// Deletes an item that is there, with its links.
pub(super) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    transaction.execute("DELETE FROM links WHERE one = ?1 OR other = ?1", [id])?;
    transaction.execute("DELETE FROM ticket_links WHERE item_id = ?1", [id])?;
    transaction.execute("DELETE FROM pins WHERE item_id = ?1", [id])?;
    transaction.execute("DELETE FROM items WHERE id = ?1", [id])?;
    operation.deleted_for_good(Record::Item, id)
}

/// What the record of changes says of an item. Its format is told by its content.
pub(super) fn kept(item: &Item) -> Result<Value, RecordError> {
    let mut item =
        serde_json::to_value(item).map_err(|error| RecordError::Storage(error.to_string()))?;
    if let Some(fields) = item.as_object_mut() {
        fields.remove("format");
    }
    Ok(item)
}

pub(super) fn find(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> rusqlite::Result<Option<Item>> {
    transaction
        .prepare_cached(
            "SELECT * FROM items WHERE id = ?1 AND workspace_id = ?2 AND project_id IS ?3",
        )?
        .query_row(params![id, at.workspace, at.project], item_of)
        .optional()
}

fn is_anywhere(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached("SELECT 1 FROM items WHERE id = ?1")?
        .exists([id])
}

/// The item `id`, when it is at `revision`.
fn item_at(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    revision: u32,
) -> Result<Item, RecordError> {
    let item = find(transaction, at, id)?.ok_or(RecordError::ItemNotFound)?;
    if item.revision == revision {
        Ok(item)
    } else {
        Err(RecordError::ItemChanged)
    }
}

/// The kind of the item `id`, which must be there.
pub(super) fn kind_of(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> Result<ItemKind, RecordError> {
    transaction
        .prepare_cached(
            "SELECT kind FROM items WHERE id = ?1 AND workspace_id = ?2 AND project_id IS ?3",
        )?
        .query_row(params![id, at.workspace, at.project], |row| {
            row.get(0).map(|Word(kind)| kind)
        })
        .optional()?
        .ok_or(RecordError::ItemNotFound)
}

fn linked_to(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<Vec<Id>> {
    transaction
        .prepare_cached(
            "SELECT iif(one = ?1, other, one) FROM links WHERE one = ?1 OR other = ?1
             ORDER BY number",
        )?
        .query_map([id], |row| row.get(0))?
        .collect()
}

pub(super) fn insert(
    transaction: &Transaction<'_>,
    workspace: Id,
    item: &Item,
) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO items (id, workspace_id, project_id, folder_id, place, revision, kind, title,
         created_at, updated_at, content)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
        params![
            item.id,
            workspace,
            item.project_id,
            item.folder_id,
            item.place,
            item.revision,
            Word(item.details.content.kind()),
            item.details.title,
            Moment(item.created_at),
            Moment(item.updated_at),
            Json(&item.details.content)
        ],
    )?;
    Ok(())
}

/// Links two items that are there, and tells whether they were not linked before.
pub(super) fn insert_link(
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

/// An item of a list, without its links.
fn summary_of(row: &Row<'_>) -> rusqlite::Result<ItemSummary> {
    let (Word(kind), Moment(updated_at)) = (row.get("kind")?, row.get("updated_at")?);
    Ok(ItemSummary {
        id: row.get("id")?,
        folder_id: row.get("folder_id")?,
        place: row.get("place")?,
        kind,
        title: row.get("title")?,
        revision: row.get("revision")?,
        linked: Vec::new(),
        updated_at,
    })
}

fn item_of(row: &Row<'_>) -> rusqlite::Result<Item> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    let Json(content) = row.get("content")?;
    let details = ItemDetails {
        title: row.get("title")?,
        content,
    };
    Ok(Item {
        id: row.get("id")?,
        project_id: row.get("project_id")?,
        folder_id: row.get("folder_id")?,
        place: row.get("place")?,
        revision: row.get("revision")?,
        format: details.content.format(),
        details,
        created_at,
        updated_at,
    })
}
