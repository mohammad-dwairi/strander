//! The files of the items: `<id of the project>.json` for each project, and `workspace-<id of the workspace>.json` in the
//! same shape, but at a version of its own, for those of a workspace itself. Read here as their last version says it.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use serde::Deserialize;
use serde_json::{Value, json};
use time::OffsetDateTime;

use crate::foundation::local_files;
use crate::foundation::local_files::LocalError;
use crate::foundation::values::{Id, Line};
use crate::records::content::folder::{Folder, deal_out};
use crate::records::content::item::{Item, ItemDetails, ItemKind};
use crate::records::places::place::Place;

pub(super) const FOLDER: &str = "items";

/// The file of a workspace since a scratch has a name of its own, where the version before had the first line of its text.
const NAMED_SCRATCHES: u64 = 2;

/// The last version of a file, since a document has that name, where the versions before called it a note.
const fn version(project: Option<Id>) -> u64 {
    match project {
        Some(_) => 4,
        None => 5,
    }
}

/// The version of a file since what is beside each other has an order.
const fn ordered(project: Option<Id>) -> u64 {
    match project {
        Some(_) => 3,
        None => 4,
    }
}

/// What a file holds. An older one without folders has everything at the top level.
#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Document {
    version: u64,
    #[serde(default)]
    pub(super) folders: Vec<Folder>,
    items: Vec<Kept>,
    /// The pairs of items that are linked, in either order.
    pub(super) links: Vec<(Id, Id)>,
}

/// An item as it was kept.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Kept {
    id: Id,
    #[serde(default)]
    folder_id: Option<Id>,
    #[serde(default)]
    place: u32,
    revision: u32,
    details: ItemDetails,
    #[serde(with = "time::serde::rfc3339")]
    created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    updated_at: OffsetDateTime,
}

pub(super) fn path(data_folder: &Path, at: Place) -> PathBuf {
    let name = match at.project {
        Some(project) => format!("{project}.json"),
        None => format!("workspace-{}.json", at.workspace),
    };
    data_folder.join(FOLDER).join(name)
}

impl Document {
    /// Reads the file at `path`, of `project` or of a workspace itself. A missing file has nothing in it.
    pub(super) fn read(path: &Path, project: Option<Id>) -> Result<Self, LocalError> {
        let Some(mut file) = local_files::read::<Value>(path, version(project))? else {
            return Ok(Self::default());
        };
        if file["version"].as_u64() < Some(version(project)) {
            name_documents(&mut file);
        }
        leave_out_plans(&mut file);
        let mut document: Self = serde_json::from_value(file).map_err(LocalError::damaged)?;
        if !document.is_whole() {
            return Err(LocalError::Damaged(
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

    pub(super) fn take_items(&mut self, project: Option<Id>) -> impl Iterator<Item = Item> {
        std::mem::take(&mut self.items)
            .into_iter()
            .map(move |item| Item {
                id: item.id,
                project_id: project,
                folder_id: item.folder_id,
                place: item.place,
                revision: item.revision,
                details: item.details,
                created_at: item.created_at,
                updated_at: item.updated_at,
            })
    }

    /// Gives the scratches of version 1 their names, `scratch1` and so on, the oldest first. Their first lines stay in
    /// their texts.
    fn name_scratches(&mut self) -> Result<(), LocalError> {
        let scratches =
            (self.items.iter_mut()).filter(|item| item.details.content.kind() == ItemKind::Scratch);
        for (item, number) in scratches.zip(1..) {
            item.details.title =
                Line::parse(&format!("scratch{number}")).map_err(LocalError::Damaged)?;
        }
        Ok(())
    }

    /// Gives what a file without an order holds the one it was shown in: the folders first, and each by its name.
    fn order_by_name(&mut self) {
        let folders = (self.folders.iter_mut())
            .map(|folder| (false, folder.name.as_str(), &mut folder.place));
        let items = (self.items.iter_mut())
            .map(|item| (true, item.details.title.as_str(), &mut item.place));
        let mut rows: Vec<_> = folders.chain(items).collect();
        for ((.., place), number) in rows.iter_mut().zip(1..) {
            **place = number;
        }
        deal_out(rows);
    }

    /// Whether each folder and each item can be reached from the top level.
    fn is_whole(&self) -> bool {
        let parents: HashMap<_, _> = (self.folders.iter())
            .map(|folder| (folder.id, folder.parent_id))
            .collect();
        let is_reached = |mut parent: Option<Id>| {
            // A way up that is longer than there are folders goes round in a circle.
            for _ in 0..=parents.len() {
                match parent {
                    None => return true,
                    Some(id) => match parents.get(&id) {
                        Some(&next) => parent = next,
                        None => return false,
                    },
                }
            }
            false
        };
        parents.len() == self.folders.len()
            && self.folders.iter().all(|f| is_reached(f.parent_id))
            && (self.items.iter())
                .all(|item| item.folder_id.is_none_or(|id| parents.contains_key(&id)))
    }
}

/// A plan was a kind of item until documents had templates. None is taken over: it stays in its file alone.
fn leave_out_plans(file: &mut Value) {
    if let Some(items) = file.get_mut("items").and_then(Value::as_array_mut) {
        items.retain(|item| {
            item.pointer("/details/content/kind")
                .is_none_or(|kind| kind != "plan")
        });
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
