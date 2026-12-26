//! The folders of a project and of a workspace, kept in a real folder.

use std::fs;

use rover_core::records::{Folder, ItemDetails, MOST_FOLDERS, RecordError, Records};
use rover_core::values::{Id, Line};
use serde_json::{Value, from_value, json};

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

fn details(kind: &str) -> ItemDetails {
    from_value(json!({"title": "Raft", "content": {"kind": kind, "text": ""}})).unwrap()
}

/// One project, or the workspace itself, with the calls on it.
struct Place {
    folder: tempfile::TempDir,
    records: Records,
    project: Option<Id>,
}

impl Place {
    async fn new(project: Option<usize>) -> Self {
        let folder = tempfile::tempdir().unwrap();
        let records = Records::new(folder.path());
        let name = Line::parse("Acme").unwrap();
        (records.create_workspace(id(WORKSPACE), name).await).unwrap();
        let details = from_value(json!({"name": "Checkout speed", "description": ""})).unwrap();
        (records
            .create_project(id(WORKSPACE), id(PROJECT), details)
            .await)
            .unwrap();
        Self {
            folder,
            records,
            project: project.map(id),
        }
    }

    async fn project() -> Self {
        Self::new(Some(PROJECT)).await
    }

    async fn create(
        &self,
        folder: usize,
        parent: Option<usize>,
        name: &str,
    ) -> Result<Folder, RecordError> {
        let name = Line::parse(name).unwrap();
        (self.records)
            .create_folder(
                id(WORKSPACE),
                self.project,
                id(folder),
                parent.map(id),
                name,
            )
            .await
    }

    async fn rename(
        &self,
        folder: usize,
        revision: u32,
        name: &str,
    ) -> Result<Folder, RecordError> {
        let name = Line::parse(name).unwrap();
        (self.records)
            .change_folder(id(WORKSPACE), self.project, id(folder), revision, name)
            .await
    }

    async fn move_to(&self, folder: usize, parent: Option<usize>) -> Result<(), RecordError> {
        (self.records)
            .move_folder(id(WORKSPACE), self.project, id(folder), parent.map(id))
            .await
    }

    async fn delete(&self, folder: usize, revision: u32) -> Result<(), RecordError> {
        (self.records)
            .delete_folder(id(WORKSPACE), self.project, id(folder), revision)
            .await
    }

    async fn write(
        &self,
        item: usize,
        folder: Option<usize>,
        kind: &str,
    ) -> Result<(), RecordError> {
        let (workspace, item, folder) = (id(WORKSPACE), id(item), folder.map(id));
        (self.records)
            .create_item(workspace, self.project, item, folder, details(kind))
            .await
            .map(drop)
    }

    async fn move_item(&self, item: usize, folder: Option<usize>) -> Result<(), RecordError> {
        (self.records)
            .move_item(id(WORKSPACE), self.project, id(item), folder.map(id))
            .await
    }

    /// Each folder and the one it is in, as another launch reads them.
    async fn folders(&self) -> Vec<(Id, Option<Id>)> {
        let records = Records::new(self.folder.path());
        let folders = records.list_folders(id(WORKSPACE), self.project).await;
        (folders.unwrap().iter())
            .map(|folder| (folder.id, folder.parent_id))
            .collect()
    }

    /// Each item, the folder it is in and its revision, as another launch reads them.
    async fn items(&self) -> Vec<(Id, Option<Id>, u32)> {
        let records = Records::new(self.folder.path());
        let items = records.list_items(id(WORKSPACE), self.project).await;
        (items.unwrap().iter())
            .map(|item| (item.id, item.folder_id, item.revision))
            .collect()
    }

    fn file(&self) -> std::path::PathBuf {
        let name = match self.project {
            Some(project) => format!("items/{project}.json"),
            None => format!("items/workspace-{}.json", id(WORKSPACE)),
        };
        self.folder.path().join(name)
    }
}

#[tokio::test]
async fn should_keep_folders_in_folders_with_what_is_in_them() {
    for project in [Some(PROJECT), None] {
        let place = Place::new(project).await;
        let payments = place.create(1, None, "Payments").await.unwrap();
        assert_eq!((payments.revision, payments.parent_id), (1, None));
        place.create(2, Some(1), "API").await.unwrap();
        place.write(11, Some(2), "note").await.unwrap();

        assert_eq!(place.folders().await, [(id(1), None), (id(2), Some(id(1)))]);
        assert_eq!(place.items().await, [(id(11), Some(id(2)), 1)]);
        // The same intent again, as after a lost answer.
        assert_eq!(place.create(1, None, "Other").await, Ok(payments));
        assert_eq!(
            place.create(3, Some(9), "API").await,
            Err(RecordError::FolderNotFound)
        );
        assert_eq!(
            place.write(12, Some(9), "note").await,
            Err(RecordError::FolderNotFound)
        );
    }
}

#[tokio::test]
async fn should_move_an_item_without_changing_it_or_its_links() {
    let place = Place::project().await;
    place.create(1, None, "Payments").await.unwrap();
    place.write(11, None, "note").await.unwrap();
    place.write(12, None, "note").await.unwrap();
    let project = Some(id(PROJECT));
    (place.records)
        .link_items(id(WORKSPACE), project, id(11), id(12))
        .await
        .unwrap();
    let before = (place
        .records
        .read_item(id(WORKSPACE), project, id(11))
        .await)
        .unwrap();

    place.move_item(11, Some(1)).await.unwrap();

    let after = (place
        .records
        .read_item(id(WORKSPACE), project, id(11))
        .await)
        .unwrap();
    assert_eq!(after.folder_id, Some(id(1)));
    assert_eq!(
        (after.revision, after.updated_at),
        (before.revision, before.updated_at)
    );
    let items = place.records.list_items(id(WORKSPACE), project).await;
    assert_eq!(items.unwrap()[0].linked, [id(12)]);
    place.move_item(11, None).await.unwrap();
    assert_eq!(place.items().await[0], (id(11), None, 1));
    assert_eq!(
        place.move_item(11, Some(9)).await,
        Err(RecordError::FolderNotFound)
    );
    assert_eq!(
        place.move_item(19, Some(1)).await,
        Err(RecordError::ItemNotFound)
    );
}

#[tokio::test]
async fn should_never_put_a_folder_into_itself() {
    let place = Place::project().await;
    place.create(1, None, "Payments").await.unwrap();
    place.create(2, Some(1), "API").await.unwrap();
    place.create(3, Some(2), "Errors").await.unwrap();

    for inner in [1, 2, 3] {
        assert_eq!(
            place.move_to(1, Some(inner)).await,
            Err(RecordError::FolderInItself)
        );
    }
    place.move_to(3, None).await.unwrap();
    place.move_to(1, Some(3)).await.unwrap();

    assert_eq!(
        place.folders().await,
        [(id(1), Some(id(3))), (id(2), Some(id(1))), (id(3), None)]
    );
}

#[tokio::test]
async fn should_give_each_name_once_beside_each_other() {
    let place = Place::project().await;
    place.create(1, None, "Payments").await.unwrap();
    let taken = RecordError::FolderNameTaken;
    assert_eq!(place.create(2, None, "payments").await, Err(taken));

    // Elsewhere the name is free.
    place.create(2, Some(1), "Payments").await.unwrap();
    assert_eq!(
        place.move_to(2, None).await,
        Err(RecordError::FolderNameTaken)
    );
    place.create(3, None, "API").await.unwrap();
    assert_eq!(
        place.rename(3, 1, "PAYMENTS").await,
        Err(RecordError::FolderNameTaken)
    );

    let renamed = place.rename(1, 1, "PAYMENTS").await.unwrap();
    assert_eq!((renamed.revision, renamed.name.as_str()), (2, "PAYMENTS"));
    assert_eq!(
        place.rename(1, 1, "Late").await,
        Err(RecordError::FolderChanged)
    );
    assert_eq!(
        place.rename(9, 1, "Gone").await,
        Err(RecordError::FolderNotFound)
    );
}

#[tokio::test]
async fn should_move_up_what_is_in_a_deleted_folder() {
    let place = Place::project().await;
    place.create(1, None, "Payments").await.unwrap();
    place.create(2, Some(1), "API").await.unwrap();
    place.create(3, Some(2), "API").await.unwrap();
    place.write(11, Some(2), "note").await.unwrap();
    place.write(12, Some(3), "note").await.unwrap();

    assert_eq!(place.delete(2, 2).await, Err(RecordError::FolderChanged));
    place.delete(2, 1).await.unwrap();

    assert_eq!(place.folders().await, [(id(1), None), (id(3), Some(id(1)))]);
    assert_eq!(
        place.items().await,
        [(id(11), Some(id(1)), 1), (id(12), Some(id(3)), 1)]
    );

    // Two folders of one name would be beside each other.
    place.create(4, None, "api").await.unwrap();
    assert_eq!(place.delete(1, 1).await, Err(RecordError::FolderNameTaken));
    assert_eq!(place.folders().await.len(), 3);
}

#[tokio::test]
async fn should_keep_scratches_out_of_folders() {
    let place = Place::new(None).await;
    place.create(1, None, "Payments").await.unwrap();
    place.write(11, None, "scratch").await.unwrap();

    assert_eq!(
        place.move_item(11, Some(1)).await,
        Err(RecordError::ScratchInFolder)
    );
    assert_eq!(
        place.write(12, Some(1), "scratch").await,
        Err(RecordError::ScratchInFolder)
    );
}

#[tokio::test]
async fn should_find_at_the_top_level_what_was_kept_before_there_were_folders() {
    for (project, version) in [(Some(PROJECT), 1), (None, 2)] {
        let place = Place::new(project).await;
        place.write(11, None, "note").await.unwrap();
        place.write(12, None, "note").await.unwrap();
        (place.records)
            .link_items(id(WORKSPACE), place.project, id(11), id(12))
            .await
            .unwrap();
        let mut file: Value = serde_json::from_slice(&fs::read(place.file()).unwrap()).unwrap();
        file["version"] = json!(version);
        file.as_object_mut().unwrap().remove("folders");
        for item in file["items"].as_array_mut().unwrap() {
            item.as_object_mut().unwrap().remove("folderId");
        }
        fs::write(place.file(), file.to_string()).unwrap();

        assert_eq!(place.folders().await, []);
        assert_eq!(place.items().await, [(id(11), None, 1), (id(12), None, 1)]);

        place.create(1, None, "Payments").await.unwrap();
        place.move_item(11, Some(1)).await.unwrap();
        let items = place.records.list_items(id(WORKSPACE), place.project).await;
        assert_eq!(items.unwrap()[0].linked, [id(12)]);
    }
}

#[tokio::test]
async fn should_refuse_a_file_in_which_something_cannot_be_reached() {
    let place = Place::project().await;
    place.create(1, None, "Payments").await.unwrap();
    place.create(2, Some(1), "API").await.unwrap();
    place.write(11, Some(2), "note").await.unwrap();
    let whole: Value = serde_json::from_slice(&fs::read(place.file()).unwrap()).unwrap();
    for (pointer, value) in [
        ("/folders/0/parentId", json!(id(2))),
        ("/folders/0/parentId", json!(id(9))),
        ("/folders/1/id", json!(id(1))),
        ("/items/0/folderId", json!(id(9))),
    ] {
        let mut file = whole.clone();
        *file.pointer_mut(pointer).unwrap() = value;
        fs::write(place.file(), file.to_string()).unwrap();

        let refused = place.create(3, None, "More").await;

        assert!(
            matches!(refused, Err(RecordError::ItemsDamaged(_))),
            "{pointer}: {refused:?}"
        );
        assert_eq!(fs::read_to_string(place.file()).unwrap(), file.to_string());
    }
}

#[tokio::test]
async fn should_refuse_one_folder_too_many() {
    let place = Place::project().await;
    place.create(0, None, "Folder 0").await.unwrap();
    let mut file: Value = serde_json::from_slice(&fs::read(place.file()).unwrap()).unwrap();
    let one = file["folders"][0].clone();
    file["folders"] = (0..MOST_FOLDERS)
        .map(|number| {
            let mut folder = one.clone();
            folder["id"] = json!(id(number));
            folder["name"] = json!(format!("Folder {number}"));
            folder
        })
        .collect();
    fs::write(place.file(), file.to_string()).unwrap();

    assert_eq!(
        place.create(MOST_FOLDERS, None, "One more").await,
        Err(RecordError::TooManyFolders)
    );
}
