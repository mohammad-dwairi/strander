//! The folders of a project or of a workspace itself, in the file of its items, and the order of what is in them.

use std::collections::HashMap;

use time::OffsetDateTime;

use super::RecordsFile;
use super::items::{Document, Kept};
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

    /// The place for what comes into `parent`: right before `before`, for which all that follows makes room, or after
    /// everything when nothing of that id is there.
    pub(super) fn place_for(&mut self, parent: Option<Id>, before: Option<Id>) -> u32 {
        let folders =
            (self.folders.iter()).map(|folder| (folder.id, folder.parent_id, folder.place));
        let items = (self.items.iter()).map(|item| (item.id, item.folder_id, item.place));
        let mut last = 0;
        let mut found = None;
        for (id, within, place) in folders.chain(items) {
            last = last.max(place);
            if Some(id) == before && within == parent {
                found = Some(place);
            }
        }
        let Some(found) = found else {
            return last.saturating_add(1);
        };
        for place in self.places().filter(|place| **place >= found) {
            *place = place.saturating_add(1);
        }
        found
    }

    fn places(&mut self) -> impl Iterator<Item = &mut u32> {
        let folders = self.folders.iter_mut().map(|folder| &mut folder.place);
        folders.chain(self.items.iter_mut().map(|item| &mut item.place))
    }

    /// Gives what a file without an order holds the one it was shown in: the folders first, and each by its name.
    pub(super) fn order_by_name(&mut self) {
        for (place, number) in self.places().zip(1..) {
            *place = number;
        }
        self.sort(|_| true, |_| true);
    }

    /// Deals out the places of some folders and items among them again, the folders first, and each by its name.
    fn sort(&mut self, folders: impl Fn(&Folder) -> bool, items: impl Fn(&Kept) -> bool) {
        let folders = (self.folders.iter_mut())
            .filter(|folder| folders(folder))
            .map(|folder| ((false, natural(folder.name.as_str())), &mut folder.place));
        let items = (self.items.iter_mut())
            .filter(|item| items(item))
            .map(|item| {
                (
                    (true, natural(item.details.title.as_str())),
                    &mut item.place,
                )
            });
        let mut rows: Vec<_> = folders.chain(items).collect();
        let mut places: Vec<_> = rows.iter().map(|(_, place)| **place).collect();
        places.sort_unstable();
        rows.sort_by(|(one, _), (other, _)| one.cmp(other));
        for ((_, place), sorted) in rows.into_iter().zip(places) {
            *place = sorted;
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
                place: document.place_for(parent, None),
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
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            let place = document.folder_place(id)?;
            document.check_folder(parent)?;
            if document.is_within(parent, id) {
                return Err(RecordError::FolderInItself);
            }
            document.check_name(id, parent, &document.folders[place].name)?;
            if before != Some(id) {
                document.folders[place].place = document.place_for(parent, before);
            }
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
            let Folder {
                parent_id: parent,
                place,
                ..
            } = document.folders.remove(place);
            for folder in document.folders.iter().filter(|f| f.parent_id == Some(id)) {
                document.check_name(folder.id, parent, &folder.name)?;
            }
            // What was in it stands together where it was, in the order it had. What follows makes room.
            let mut inside: Vec<_> = (document.folders.iter())
                .filter(|folder| folder.parent_id == Some(id))
                .map(|folder| (folder.place, folder.id))
                .chain(
                    (document.items.iter())
                        .filter(|item| item.folder_id == Some(id))
                        .map(|item| (item.place, item.id)),
                )
                .collect();
            inside.sort_by_key(|&(place, _)| place);
            let room = u32::try_from(inside.len()).unwrap_or(u32::MAX);
            for after in document.places().filter(|after| **after > place) {
                *after = after.saturating_add(room);
            }
            let at = |id| inside.iter().position(|&(_, inner)| inner == id);
            for folder in &mut document.folders {
                if let Some(at) = at(folder.id) {
                    folder.parent_id = parent;
                    folder.place = place.saturating_add(at as u32);
                }
            }
            for item in &mut document.items {
                if let Some(at) = at(item.id) {
                    item.folder_id = parent;
                    item.place = place.saturating_add(at as u32);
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
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            let place = document.place_of(id)?;
            document.check_folder(folder)?;
            let item = &document.items[place];
            if folder.is_some() && item.details.content.kind() == ItemKind::Scratch {
                return Err(RecordError::ScratchInFolder);
            }
            if before != Some(id) {
                document.items[place].place = document.place_for(folder, before);
            }
            document.items[place].folder_id = folder;
            self.write_items(workspace, project, document)
        })
    }

    pub(in crate::records) fn sort_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Option<Id>,
    ) -> Result<(), RecordError> {
        self.within_place(workspace, project, |document| {
            document.check_folder(id)?;
            document.sort(
                |folder| folder.parent_id == id,
                |item| item.folder_id == id && item.details.content.kind() != ItemKind::Scratch,
            );
            self.write_items(workspace, project, document)
        })
    }
}
