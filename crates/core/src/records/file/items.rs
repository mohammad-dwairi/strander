//! The items of each project and the folders they are in, in a file beside that of the projects: `items/<id of the project>.json`. Those
//! of a workspace itself are in `items/workspace-<id of the workspace>.json`, in the same shape but at a version of their own. Reads and writes run
//! under the lock of the projects' file, so a project is there as long as its items are written.

use std::cmp::Reverse;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use time::OffsetDateTime;

use super::RecordsFile;
use crate::local::{self, LocalError};
use crate::records::{
    Folder, Item, ItemDetails, ItemKind, ItemSummary, LastSaved, MOST_ITEMS, RecentItem,
    RecordError,
};
use crate::values::{Id, Line};

const FOLDER: &str = "items";
/// The versions of the two files. Raise one with every change of its shape or of what it says. Each was raised last when
/// a note became a document, before that when what is beside each other got an order, and before that when folders came:
/// what an older file holds is at the top level.
const PROJECT_VERSION: u64 = 4;
const WORKSPACE_VERSION: u64 = 5;
/// The file of a workspace since a scratch has a name of its own, where the version before had the first line of its text.
const NAMED_SCRATCHES: u64 = 2;

const fn version(project: Option<Id>) -> u64 {
    match project {
        Some(_) => PROJECT_VERSION,
        None => WORKSPACE_VERSION,
    }
}

/// The version of a file since what is beside each other has an order.
const fn ordered(project: Option<Id>) -> u64 {
    match project {
        Some(_) => 3,
        None => 4,
    }
}

/// The version of a file since a document has that name, where the versions before called it a note.
const fn named_documents(project: Option<Id>) -> u64 {
    match project {
        Some(_) => 4,
        None => 5,
    }
}

/// What a file holds. An item that is a document is a `Content::Document`.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Document {
    version: u64,
    #[serde(default)]
    pub(super) folders: Vec<Folder>,
    pub(super) items: Vec<Kept>,
    /// The pairs of items that are linked, each once and in either order.
    links: Vec<(Id, Id)>,
}

/// An item as it is kept.
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Kept {
    pub(super) id: Id,
    /// The folder it is in, or nothing at the top level.
    #[serde(default)]
    pub(super) folder_id: Option<Id>,
    #[serde(default)]
    pub(super) place: u32,
    revision: u32,
    pub(super) details: ItemDetails,
    #[serde(with = "time::serde::rfc3339")]
    created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    updated_at: OffsetDateTime,
}

impl Kept {
    fn item(&self, project: Option<Id>) -> Item {
        Item {
            id: self.id,
            project_id: project,
            folder_id: self.folder_id,
            place: self.place,
            revision: self.revision,
            format: self.details.content.format(),
            details: self.details.clone(),
            created_at: self.created_at,
            updated_at: self.updated_at,
        }
    }
}

impl Document {
    /// Reads the file at `path`, of `project` or of a workspace itself. A missing file gives `None`.
    fn read(path: &Path, project: Option<Id>) -> Result<Option<Self>, LocalError> {
        let Some(mut file) = local::read::<Value>(path, version(project))? else {
            return Ok(None);
        };
        if file["version"].as_u64() < Some(named_documents(project)) {
            name_documents(&mut file);
        }
        serde_json::from_value(file)
            .map(Some)
            .map_err(LocalError::damaged)
    }

    /// Gives the scratches of version 1 their names, `scratch1` and so on, the oldest first. Their first lines stay in
    /// their texts. Each read gives the same names until a write keeps them.
    fn name_scratches(&mut self) -> Result<(), RecordError> {
        let scratches =
            (self.items.iter_mut()).filter(|item| item.details.content.kind() == ItemKind::Scratch);
        for (item, number) in scratches.zip(1..) {
            item.details.title = Line::parse(&format!("scratch{number}"))
                .map_err(|error| RecordError::ItemsDamaged(error.to_string()))?;
        }
        Ok(())
    }

    pub(super) fn place_of(&self, id: Id) -> Result<usize, RecordError> {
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

    fn summary(&self, item: &Kept) -> ItemSummary {
        ItemSummary {
            id: item.id,
            folder_id: item.folder_id,
            place: item.place,
            kind: item.details.content.kind(),
            title: item.details.title.clone(),
            revision: item.revision,
            linked: self.linked_to(item.id),
            updated_at: item.updated_at,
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
    /// The files tell it themselves: what was deleted has no date any more, a link never had one, and no file needs to
    /// be read for it.
    pub(in crate::records) fn last_saved(&self, workspace: Id) -> Result<LastSaved, RecordError> {
        self.within(workspace, |document| {
            let projects = (document.projects.iter())
                .filter(|project| project.workspace_id == workspace)
                .map(|project| Some(project.id));
            let mut last = None;
            for place in projects.chain([None]) {
                last = last.max(local::written_at(&self.items_path(workspace, place))?);
            }
            last = last.max(local::written_at(&self.reminders_path(workspace))?);
            Ok(LastSaved {
                at: last.map(OffsetDateTime::from),
            })
        })
    }

    /// Reads the files from the one written last on, and no more of them once `most` items are newer than the next one:
    /// no item in a file was changed after the file was written.
    pub(in crate::records) fn list_recent_items(
        &self,
        workspace: Id,
        most: usize,
    ) -> Result<Vec<RecentItem>, RecordError> {
        self.within(workspace, |document| {
            let projects = (document.projects.iter())
                .filter(|project| project.workspace_id == workspace)
                .map(|project| Some(project.id));
            let mut files = Vec::new();
            for project in projects.chain([None]) {
                let written = local::written_at(&self.items_path(workspace, project))?;
                files.extend(written.map(|at| (OffsetDateTime::from(at), project)));
            }
            files.sort_unstable_by_key(|&(at, _)| Reverse(at));
            let mut recent: Vec<RecentItem> = Vec::new();
            for (written, project) in files {
                if (recent.get(most.saturating_sub(1)))
                    .is_some_and(|last| last.item.updated_at > written)
                {
                    break;
                }
                let place = self.read_place(workspace, project)?;
                recent.extend(place.items.iter().map(|item| RecentItem {
                    project_id: project,
                    item: place.summary(item),
                }));
                recent.sort_by_key(|recent| Reverse(recent.item.updated_at));
                recent.truncate(most);
            }
            Ok(recent)
        })
    }

    pub(in crate::records) fn list_items(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<ItemSummary>, RecordError> {
        self.within_place(workspace, project, |document| {
            Ok((document.items.iter())
                .map(|item| document.summary(item))
                .collect())
        })
    }

    pub(in crate::records) fn read_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
    ) -> Result<Item, RecordError> {
        self.within_place(workspace, project, |document| {
            Ok(document.items[document.place_of(id)?].item(project))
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
        self.within_place(workspace, project, |document| {
            if let Ok(place) = document.place_of(id) {
                return Ok(document.items[place].item(project));
            }
            if !details.content.kind().is_in(project) {
                return Err(RecordError::ItemElsewhere);
            }
            if folder.is_some() && details.content.kind() == ItemKind::Scratch {
                return Err(RecordError::ScratchInFolder);
            }
            document.check_folder(folder)?;
            if document.items.len() >= MOST_ITEMS {
                return Err(RecordError::TooManyItems);
            }
            let now = OffsetDateTime::now_utc();
            let kept = Kept {
                id,
                folder_id: folder,
                place: document.place_for(folder, None),
                revision: 1,
                details,
                created_at: now,
                updated_at: now,
            };
            let item = kept.item(project);
            document.items.push(kept);
            self.write_items(workspace, project, document)?;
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
        self.within_place(workspace, project, |document| {
            let place = document.place_at(id, revision)?;
            let kept = &mut document.items[place];
            if kept.details.content.kind() != details.content.kind() {
                return Err(RecordError::ItemOfOtherKind);
            }
            kept.revision += 1;
            kept.details = details;
            kept.updated_at = OffsetDateTime::now_utc();
            let item = kept.item(project);
            self.write_items(workspace, project, document)?;
            Ok(item)
        })
    }

    pub(in crate::records) fn delete_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            let place = document.place_at(id, revision)?;
            document.items.remove(place);
            (document.links).retain(|&(one, other)| one != id && other != id);
            self.write_items(workspace, project, document)
        })
    }

    pub(in crate::records) fn link_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            if one == other {
                return Err(RecordError::LinkToItself);
            }
            document.place_of(one)?;
            document.place_of(other)?;
            if document.linked_to(one).contains(&other) {
                return Ok(());
            }
            document.links.push((one, other));
            self.write_items(workspace, project, document)
        })
    }

    pub(in crate::records) fn unlink_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            if !document.linked_to(one).contains(&other) {
                return Ok(());
            }
            (document.links).retain(|&link| link != (one, other) && link != (other, one));
            self.write_items(workspace, project, document)
        })
    }

    pub(super) fn items_path(&self, workspace: Id, project: Option<Id>) -> PathBuf {
        let name = match project {
            Some(project) => format!("{project}.json"),
            None => format!("workspace-{workspace}.json"),
        };
        self.path.with_file_name(FOLDER).join(name)
    }

    /// Gives `work` the items of a project that must exist, or those of the workspace itself, while nothing else reads
    /// or writes them.
    pub(super) fn within_place<T>(
        &self,
        workspace: Id,
        project: Option<Id>,
        work: impl FnOnce(&mut Document) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.within(workspace, |projects| {
            let is_in =
                |id| (projects.projects.iter()).any(|p| p.id == id && p.workspace_id == workspace);
            if !project.is_none_or(is_in) {
                return Err(RecordError::ProjectNotFound);
            }
            work(&mut self.read_place(workspace, project)?)
        })
    }

    /// What a project that exists has, or the workspace itself, as today's version says it.
    fn read_place(&self, workspace: Id, project: Option<Id>) -> Result<Document, RecordError> {
        let read = Document::read(&self.items_path(workspace, project), project);
        let mut document = read.map_err(damaged)?.unwrap_or_default();
        if !document.is_whole() {
            return Err(RecordError::ItemsDamaged(
                "something is in a folder that cannot be reached".into(),
            ));
        }
        if project.is_none() && document.version < NAMED_SCRATCHES {
            document.name_scratches()?;
        }
        if document.version < ordered(project) {
            document.order_by_name();
        }
        Ok(document)
    }

    pub(super) fn write_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        document: &mut Document,
    ) -> Result<(), RecordError> {
        document.version = version(project);
        Ok(local::write(
            &self.items_path(workspace, project),
            document,
        )?)
    }
}

/// Calls each note of an older file a document. Nothing else about it changed, and only a file is read so: a note is no
/// kind that the page can send.
fn name_documents(file: &mut Value) {
    let items = file.get_mut("items").and_then(Value::as_array_mut);
    for item in items.into_iter().flatten() {
        if let Some(kind) = item.pointer_mut("/details/content/kind")
            && kind == "note"
        {
            *kind = json!("document");
        }
    }
}

/// Tells a damaged file of items from that of the projects: the person restores another one.
fn damaged(error: LocalError) -> RecordError {
    match error.into() {
        RecordError::Damaged(place) => RecordError::ItemsDamaged(place),
        other => other,
    }
}
