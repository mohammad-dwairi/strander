//! The items of each project, in a file of its own beside that of the projects: `items/<id of the project>.json`. Its
//! reads and writes run under the lock of the projects' file, so a project is there as long as its items are written.

use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::RecordsFile;
use crate::local;
use crate::records::{Item, ItemDetails, ItemSummary, MOST_ITEMS, RecordError};
use crate::values::Id;

const FOLDER: &str = "items";
/// Raise it with every change of the file's shape.
const VERSION: u64 = 1;

#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Document {
    version: u64,
    items: Vec<Kept>,
    /// The pairs of items that are linked, each once and in either order.
    links: Vec<(Id, Id)>,
}

/// An item as it is kept.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Kept {
    id: Id,
    revision: u32,
    details: ItemDetails,
    #[serde(with = "time::serde::rfc3339")]
    created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    updated_at: OffsetDateTime,
}

impl Kept {
    fn item(&self, project: Id) -> Item {
        Item {
            id: self.id,
            project_id: project,
            revision: self.revision,
            format: self.details.content.format(),
            details: self.details.clone(),
            created_at: self.created_at,
            updated_at: self.updated_at,
        }
    }
}

impl Document {
    fn place_of(&self, id: Id) -> Result<usize, RecordError> {
        (self.items.iter())
            .position(|item| item.id == id)
            .ok_or(RecordError::ItemNotFound)
    }

    /// Where the item `id` is, when it is at `revision`.
    fn place_at(&self, id: Id, revision: u32) -> Result<usize, RecordError> {
        let place = self.place_of(id)?;
        if self.items[place].revision == revision {
            Ok(place)
        } else {
            Err(RecordError::ItemChanged)
        }
    }

    fn linked_to(&self, id: Id) -> Vec<Id> {
        (self.links.iter())
            .filter_map(|&(one, other)| match id {
                _ if id == one => Some(other),
                _ if id == other => Some(one),
                _ => None,
            })
            .collect()
    }
}

impl RecordsFile {
    pub(in crate::records) fn list_items(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<ItemSummary>, RecordError> {
        self.within_project(workspace, project, |document| {
            let summary = |item: &Kept| ItemSummary {
                id: item.id,
                kind: item.details.content.kind(),
                title: item.details.title.clone(),
                revision: item.revision,
                linked: document.linked_to(item.id),
                updated_at: item.updated_at,
            };
            Ok(document.items.iter().map(summary).collect())
        })
    }

    pub(in crate::records) fn read_item(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<Item, RecordError> {
        self.within_project(workspace, project, |document| {
            Ok(document.items[document.place_of(id)?].item(project))
        })
    }

    pub(in crate::records) fn create_item(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.within_project(workspace, project, |document| {
            if let Ok(place) = document.place_of(id) {
                return Ok(document.items[place].item(project));
            }
            if document.items.len() >= MOST_ITEMS {
                return Err(RecordError::TooManyItems);
            }
            let now = OffsetDateTime::now_utc();
            let kept = Kept {
                id,
                revision: 1,
                details,
                created_at: now,
                updated_at: now,
            };
            let item = kept.item(project);
            document.items.push(kept);
            self.write_items(project, document)?;
            Ok(item)
        })
    }

    pub(in crate::records) fn change_item(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.within_project(workspace, project, |document| {
            let place = document.place_at(id, revision)?;
            let kept = &mut document.items[place];
            if kept.details.content.kind() != details.content.kind() {
                return Err(RecordError::ItemOfOtherKind);
            }
            kept.revision += 1;
            kept.details = details;
            kept.updated_at = OffsetDateTime::now_utc();
            let item = kept.item(project);
            self.write_items(project, document)?;
            Ok(item)
        })
    }

    pub(in crate::records) fn delete_item(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.within_project(workspace, project, |document| {
            let place = document.place_at(id, revision)?;
            document.items.remove(place);
            (document.links).retain(|&(one, other)| one != id && other != id);
            self.write_items(project, document)
        })
    }

    pub(in crate::records) fn link_items(
        &self,
        workspace: Id,
        project: Id,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.within_project(workspace, project, |document| {
            if one == other {
                return Err(RecordError::LinkToItself);
            }
            document.place_of(one)?;
            document.place_of(other)?;
            if document.linked_to(one).contains(&other) {
                return Ok(());
            }
            document.links.push((one, other));
            self.write_items(project, document)
        })
    }

    pub(in crate::records) fn unlink_items(
        &self,
        workspace: Id,
        project: Id,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.within_project(workspace, project, |document| {
            if !document.linked_to(one).contains(&other) {
                return Ok(());
            }
            (document.links).retain(|&link| link != (one, other) && link != (other, one));
            self.write_items(project, document)
        })
    }

    pub(super) fn items_path(&self, project: Id) -> PathBuf {
        self.path
            .with_file_name(FOLDER)
            .join(format!("{project}.json"))
    }

    /// Gives `work` the items of a project that must exist, while nothing else reads or writes them.
    fn within_project<T>(
        &self,
        workspace: Id,
        project: Id,
        work: impl FnOnce(&mut Document) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.within(workspace, |projects| {
            if !(projects.projects.iter()).any(|p| p.id == project && p.workspace_id == workspace) {
                return Err(RecordError::ProjectNotFound);
            }
            let read = local::read::<Document>(&self.items_path(project), VERSION);
            let mut document = read.map_err(damaged)?.unwrap_or_default();
            work(&mut document)
        })
    }

    fn write_items(&self, project: Id, document: &mut Document) -> Result<(), RecordError> {
        document.version = VERSION;
        Ok(local::write(&self.items_path(project), document)?)
    }
}

/// Tells a damaged file of items from that of the projects: the person restores another one.
fn damaged(error: local::LocalError) -> RecordError {
    match error.into() {
        RecordError::Damaged(place) => RecordError::ItemsDamaged(place),
        other => other,
    }
}
