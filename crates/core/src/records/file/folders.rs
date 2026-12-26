//! The folders of a project or of a workspace itself, in the file of its items.

use std::collections::HashMap;

use time::OffsetDateTime;

use super::RecordsFile;
use super::items::Document;
use crate::records::{Folder, ItemKind, MOST_FOLDERS, RecordError};
use crate::values::{Id, Line};

impl Document {
    /// Refuses a folder that is not there. The top level always is.
    pub(super) fn check_folder(&self, id: Option<Id>) -> Result<(), RecordError> {
        match id {
            Some(id) => self.folder_place(id).map(drop),
            None => Ok(()),
        }
    }

    /// Whether each folder and each item can be reached from the top level.
    pub(super) fn is_whole(&self) -> bool {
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

    fn folder_place(&self, id: Id) -> Result<usize, RecordError> {
        (self.folders.iter())
            .position(|folder| folder.id == id)
            .ok_or(RecordError::FolderNotFound)
    }

    /// Where the folder `id` is, when it is at `revision`.
    fn folder_place_at(&self, id: Id, revision: u32) -> Result<usize, RecordError> {
        let place = self.folder_place(id)?;
        if self.folders[place].revision == revision {
            Ok(place)
        } else {
            Err(RecordError::FolderChanged)
        }
    }

    /// Refuses `name` for the folder `id` in `parent` when another one there has it, in capitals or not.
    fn check_name(&self, id: Id, parent: Option<Id>, name: &Line<80>) -> Result<(), RecordError> {
        let name = name.as_str().to_lowercase();
        let is_taken = (self.folders.iter()).any(|other| {
            other.id != id
                && other.parent_id == parent
                && other.name.as_str().to_lowercase() == name
        });
        if is_taken {
            Err(RecordError::FolderNameTaken)
        } else {
            Ok(())
        }
    }

    /// Whether `inner` is the folder `outer`, or is in it at any depth.
    fn is_within(&self, inner: Option<Id>, outer: Id) -> bool {
        let mut at = inner;
        while let Some(id) = at {
            if id == outer {
                return true;
            }
            at = (self.folders.iter())
                .find(|folder| folder.id == id)
                .and_then(|folder| folder.parent_id);
        }
        false
    }
}

impl RecordsFile {
    pub(in crate::records) fn list_folders(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Folder>, RecordError> {
        self.within_place(workspace, project, |document| {
            Ok(std::mem::take(&mut document.folders))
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
        self.within_place(workspace, project, |document| {
            if let Ok(place) = document.folder_place(id) {
                return Ok(document.folders[place].clone());
            }
            document.check_folder(parent)?;
            document.check_name(id, parent, &name)?;
            if document.folders.len() >= MOST_FOLDERS {
                return Err(RecordError::TooManyFolders);
            }
            let now = OffsetDateTime::now_utc();
            let folder = Folder {
                id,
                parent_id: parent,
                revision: 1,
                name,
                created_at: now,
                updated_at: now,
            };
            document.folders.push(folder.clone());
            self.write_items(workspace, project, document)?;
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
        self.within_place(workspace, project, |document| {
            let place = document.folder_place_at(id, revision)?;
            document.check_name(id, document.folders[place].parent_id, &name)?;
            let folder = &mut document.folders[place];
            folder.revision += 1;
            folder.name = name;
            folder.updated_at = OffsetDateTime::now_utc();
            let changed = folder.clone();
            self.write_items(workspace, project, document)?;
            Ok(changed)
        })
    }

    pub(in crate::records) fn move_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        parent: Option<Id>,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            let place = document.folder_place(id)?;
            document.check_folder(parent)?;
            if document.is_within(parent, id) {
                return Err(RecordError::FolderInItself);
            }
            if document.folders[place].parent_id == parent {
                return Ok(());
            }
            document.check_name(id, parent, &document.folders[place].name)?;
            document.folders[place].parent_id = parent;
            self.write_items(workspace, project, document)
        })
    }

    pub(in crate::records) fn delete_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            let place = document.folder_place_at(id, revision)?;
            let parent = document.folders.remove(place).parent_id;
            for folder in document.folders.iter().filter(|f| f.parent_id == Some(id)) {
                document.check_name(folder.id, parent, &folder.name)?;
            }
            for folder in &mut document.folders {
                if folder.parent_id == Some(id) {
                    folder.parent_id = parent;
                }
            }
            for item in &mut document.items {
                if item.folder_id == Some(id) {
                    item.folder_id = parent;
                }
            }
            self.write_items(workspace, project, document)
        })
    }

    pub(in crate::records) fn move_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        folder: Option<Id>,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            let place = document.place_of(id)?;
            document.check_folder(folder)?;
            let item = &mut document.items[place];
            if folder.is_some() && item.details.content.kind() == ItemKind::Scratch {
                return Err(RecordError::ScratchInFolder);
            }
            if item.folder_id == folder {
                return Ok(());
            }
            item.folder_id = folder;
            self.write_items(workspace, project, document)
        })
    }
}
