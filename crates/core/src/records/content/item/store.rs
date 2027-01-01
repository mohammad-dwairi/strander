use std::collections::HashMap;

use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{
    Item, ItemDetails, ItemKind, ItemSummary, MOST_ITEMS, RecentItem, TourOfPullRequest, comment,
    version,
};
use crate::foundation::values::{GitHubRepository, Id};
use crate::records::RecordError;
use crate::records::content::link::linked_to;
use crate::records::content::order::{place_for, spot};
use crate::records::content::{folder, link, order};
use crate::records::database::changes::{Actor, Operation, Record};
use crate::records::database::columns::{Json, Moment, Word};
use crate::records::database::{Store, Writing, is_taken};
use crate::records::places::ai_access::OPEN;
use crate::records::places::place::Place;
use crate::records::places::workspace::check_personal;

/// What a list says of an item, so all but what is written in it.
const SUMMARY: &str = "id, project_id, folder_id, place, kind, title, revision, updated_at,
     EXISTS (SELECT 1 FROM versions WHERE item_id = items.id AND is_new) AS has_new_version,
     EXISTS (SELECT 1 FROM document_comments WHERE item_id = items.id AND is_new) AS has_new_answer";

impl Store {
    pub(super) fn move_item(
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

    pub(super) fn list_recent_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        most: usize,
    ) -> Result<Vec<RecentItem>, RecordError> {
        self.read_within(workspace, project, |transaction| {
            let mut recent: Vec<_> = transaction
                .prepare_cached(&format!(
                    "SELECT {SUMMARY}, (SELECT actor FROM operations JOIN changes ON operation_id = operations.id
                       WHERE record_id = items.id AND record = ?4 AND action IN ('create', 'change')
                       ORDER BY operations.id DESC LIMIT 1) AS actor
                     FROM items WHERE workspace_id = ?1 AND (?2 IS NULL OR project_id = ?2) AND (NOT ?5 OR {OPEN})
                     ORDER BY updated_at DESC, number DESC LIMIT ?3"
                ))?
                .query_map(params![workspace, project, most, Word(Record::Item), self.is_for_ai()], |row| {
                    let actor: Option<Actor> = row.get("actor")?;
                    Ok(RecentItem {
                        project_id: row.get("project_id")?,
                        item: summary_of(row)?,
                        app: actor.and_then(|actor| actor.app().cloned()),
                    })
                })?
                .collect::<Result<_, _>>()?;
            for RecentItem { item, .. } in &mut recent {
                item.linked = linked_to(transaction, item.id)?;
            }
            Ok(recent)
        })
    }

    pub(super) fn list_items(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<ItemSummary>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            let mut linked: HashMap<Id, Vec<Id>> = HashMap::new();
            for (one, other) in link::of_place(transaction, at)? {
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

    pub(super) fn list_tours_of_pull_request(
        &self,
        workspace: Id,
        project: Id,
        repository: &GitHubRepository,
        number: u32,
    ) -> Result<Vec<TourOfPullRequest>, RecordError> {
        self.read_place(workspace, Some(project), |transaction, at| {
            let tours = transaction
                .prepare_cached(
                    "SELECT id, title FROM items WHERE workspace_id = ?1 AND project_id IS ?2 AND kind = ?3
                       AND content ->> '$.pull.repository' = ?4 AND content ->> '$.pull.number' = ?5
                     ORDER BY updated_at DESC, number DESC",
                )?
                .query_map(
                    params![at.workspace, at.project, Word(ItemKind::Tour), repository.to_string(), number],
                    |row| {
                        Ok(TourOfPullRequest {
                            id: row.get("id")?,
                            title: row.get("title")?,
                        })
                    },
                )?
                .collect::<Result<_, _>>()?;
            Ok(tours)
        })
    }

    pub(super) fn read_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
    ) -> Result<Item, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            find(transaction, at, id)?.ok_or(RecordError::ItemNotFound)
        })
    }

    pub(super) fn create_item(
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
            if is_taken(transaction, "items", id)? {
                return Err(RecordError::ItemNotFound);
            }
            let kind = details.content.kind();
            let is_personal = check_personal(transaction, workspace).is_ok();
            kind.check_in(project, is_personal)?;
            if folder.is_some() && kind == ItemKind::Scratch {
                return Err(RecordError::ScratchInFolder);
            }
            folder::check(transaction, at, folder)?;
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
                details,
                created_at: now,
                updated_at: now,
            };
            insert(transaction, workspace, &item)?;
            version::begin(transaction, &item)?;
            at.begin(transaction, now)?
                .created(Record::Item, id, &item)?;
            Ok(item)
        })
    }

    pub(super) fn change_item(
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

    pub(super) fn link_items(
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
            if link::insert(transaction, one, other)? {
                let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
                operation.linked(one.min(other), one.max(other), true)?;
            }
            Ok(())
        })
    }

    pub(super) fn unlink_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            let (one, other) = (one.min(other), one.max(other));
            // Both items of a link are in one place.
            if find(transaction, at, one)?.is_some() && link::remove(transaction, one, other)? {
                let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
                operation.linked(one, other, false)?;
            }
            Ok(())
        })
    }
}

/// Puts an item into a folder, or at the top level, right before what `before` names or behind all.
pub(in crate::records) fn put_item(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    folder: Option<Id>,
    before: Option<Id>,
) -> Result<(), RecordError> {
    let kind = kind_of(transaction, at, id)?;
    folder::check(transaction, at, folder)?;
    if folder.is_some() && kind == ItemKind::Scratch {
        return Err(RecordError::ScratchInFolder);
    }
    if before != Some(id) {
        let place = place_for(transaction, at, folder, before)?;
        order::place(transaction, id, place)?;
    }
    order::put(transaction, id, folder)?;
    Ok(())
}

/// Writes what an item says from now on. What an app changed in a document becomes a version of it.
pub(in crate::records) fn save(
    transaction: &Writing<'_>,
    operation: &Operation<'_>,
    before: Item,
    details: ItemDetails,
) -> Result<Item, RecordError> {
    let after = put(transaction, operation, before.clone(), details)?;
    version::follow(transaction, &before, &after)?;
    Ok(after)
}

/// The same when whoever calls sees to the versions.
pub(super) fn put(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    before: Item,
    details: ItemDetails,
) -> Result<Item, RecordError> {
    let after = Item {
        revision: before.revision + 1,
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
    operation.changed(Record::Item, after.id, &before, &after)?;
    Ok(after)
}

/// Deletes an item to which nothing is linked any more, with its versions. What the changes say of it is forgotten by whoever calls.
pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    version::remove_all_of(transaction, id)?;
    comment::remove_all_of(transaction, id)?;
    transaction
        .prepare_cached("DELETE FROM items WHERE id = ?1")?
        .execute([id])?;
    Ok(())
}

/// Every item of a project.
pub(in crate::records) fn ids_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<Vec<Id>> {
    transaction
        .prepare_cached("SELECT id FROM items WHERE project_id = ?1")?
        .query_map([project], |row| row.get(0))?
        .collect()
}

pub(in crate::records) fn find(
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

/// The item `id`, when it is at `revision`.
pub(in crate::records) fn item_at(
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
pub(in crate::records) fn kind_of(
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

fn insert(transaction: &Transaction<'_>, workspace: Id, item: &Item) -> rusqlite::Result<()> {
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
        has_new_version: row.get("has_new_version")?,
        has_new_answer: row.get("has_new_answer")?,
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
        details,
        created_at,
        updated_at,
    })
}
