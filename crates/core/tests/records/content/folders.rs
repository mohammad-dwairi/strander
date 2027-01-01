//! The folders of a project and of a workspace, kept in a real folder.

use serde_json::{from_value, json};
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{Colour, Folder, ItemDetails, MOST_FOLDERS, RecordError, Records};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn details(kind: &str) -> ItemDetails {
    let mut content = json!({"kind": kind, "text": ""});
    if kind == "document" {
        content["screens"] = "headings".into();
    }
    from_value(json!({"title": "Raft", "content": content})).unwrap()
}

/// One project, or the workspace itself, with the calls on it.
struct Place {
    folder: tempfile::TempDir,
    records: Records,
    workspace: Id,
    project: Option<Id>,
}

impl Place {
    async fn new(project: Option<usize>) -> Self {
        let folder = tempfile::tempdir().unwrap();
        let records = Records::new(folder.path());
        let name = Line::parse("Acme").unwrap();
        (records.create_workspace(id(WORKSPACE), name, None).await).unwrap();
        let details =
            from_value(json!({"name": "Checkout speed", "description": "", "instructions": ""}))
                .unwrap();
        (records
            .create_project(id(WORKSPACE), id(PROJECT), details, Colour::Blue, None)
            .await)
            .unwrap();
        Self {
            folder,
            records,
            workspace: id(WORKSPACE),
            project: project.map(id),
        }
    }

    /// Personal itself, which alone has scratches.
    async fn personal() -> Self {
        let place = Self::new(None).await;
        let workspace = place.records.list_workspaces().await.unwrap()[0].id;
        Self { workspace, ..place }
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
                self.workspace,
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
            .change_folder(self.workspace, self.project, id(folder), revision, name)
            .await
    }

    async fn move_to(&self, folder: usize, parent: Option<usize>) -> Result<(), RecordError> {
        (self.records)
            .move_folder(
                self.workspace,
                self.project,
                id(folder),
                parent.map(id),
                None,
            )
            .await
    }

    async fn delete(&self, folder: usize, revision: u32) -> Result<(), RecordError> {
        (self.records)
            .delete_folder(self.workspace, self.project, id(folder), revision)
            .await
    }

    async fn write(
        &self,
        item: usize,
        folder: Option<usize>,
        kind: &str,
    ) -> Result<(), RecordError> {
        let (workspace, item, folder) = (self.workspace, id(item), folder.map(id));
        (self.records)
            .create_item(workspace, self.project, item, folder, details(kind))
            .await
            .map(drop)
    }

    async fn move_item(&self, item: usize, folder: Option<usize>) -> Result<(), RecordError> {
        (self.records)
            .move_item(self.workspace, self.project, id(item), folder.map(id), None)
            .await
    }

    /// Moves an item or a folder right before another one.
    async fn move_before(&self, one: usize, parent: Option<usize>, before: usize) {
        let (parent, before) = (parent.map(id), Some(id(before)));
        let (workspace, project, one) = (self.workspace, self.project, id(one));
        let records = &self.records;
        match records
            .move_folder(workspace, project, one, parent, before)
            .await
        {
            Err(RecordError::FolderNotFound) => {
                (records
                    .move_item(workspace, project, one, parent, before)
                    .await)
                    .unwrap();
            }
            moved => moved.unwrap(),
        }
    }

    async fn sort(&self, folder: Option<usize>) -> Result<(), RecordError> {
        (self.records)
            .sort_folder(self.workspace, self.project, folder.map(id))
            .await
    }

    /// What is in a folder in its order, as another launch reads it.
    async fn order(&self, folder: Option<usize>) -> Vec<Id> {
        let records = Records::new(self.folder.path());
        let folders = records.list_folders(self.workspace, self.project).await;
        let items = records.list_items(self.workspace, self.project).await;
        let mut rows: Vec<_> = (folders.unwrap().iter())
            .map(|one| (one.parent_id, one.place, one.id))
            .chain((items.unwrap().iter()).map(|one| (one.folder_id, one.place, one.id)))
            .filter(|(parent, ..)| *parent == folder.map(id))
            .collect();
        rows.sort_unstable_by_key(|(_, place, _)| *place);
        rows.into_iter().map(|(.., id)| id).collect()
    }

    /// Each folder and the one it is in, as another launch reads them.
    async fn folders(&self) -> Vec<(Id, Option<Id>)> {
        let records = Records::new(self.folder.path());
        let folders = records.list_folders(self.workspace, self.project).await;
        (folders.unwrap().iter())
            .map(|folder| (folder.id, folder.parent_id))
            .collect()
    }

    /// Each item, the folder it is in and its revision, as another launch reads them.
    async fn items(&self) -> Vec<(Id, Option<Id>, u32)> {
        let records = Records::new(self.folder.path());
        let items = records.list_items(self.workspace, self.project).await;
        (items.unwrap().iter())
            .map(|item| (item.id, item.folder_id, item.revision))
            .collect()
    }
}

#[tokio::test]
async fn should_keep_folders_in_folders_with_what_is_in_them() {
    for project in [Some(PROJECT), None] {
        let place = Place::new(project).await;
        let payments = place.create(1, None, "Payments").await.unwrap();
        assert_eq!((payments.revision, payments.parent_id), (1, None));
        place.create(2, Some(1), "API").await.unwrap();
        place.write(11, Some(2), "document").await.unwrap();

        assert_eq!(place.folders().await, [(id(1), None), (id(2), Some(id(1)))]);
        assert_eq!(place.items().await, [(id(11), Some(id(2)), 1)]);
        // The same intent again, as after a lost answer.
        assert_eq!(place.create(1, None, "Other").await, Ok(payments));
        assert_eq!(
            place.create(3, Some(9), "API").await,
            Err(RecordError::FolderNotFound)
        );
        assert_eq!(
            place.write(12, Some(9), "document").await,
            Err(RecordError::FolderNotFound)
        );
    }
}

#[tokio::test]
async fn should_move_an_item_without_changing_it_or_its_links() {
    let place = Place::project().await;
    place.create(1, None, "Payments").await.unwrap();
    place.write(11, None, "document").await.unwrap();
    place.write(12, None, "document").await.unwrap();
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
async fn should_keep_folders_and_items_in_the_order_they_are_put_in() {
    for project in [Some(PROJECT), None] {
        let place = Place::new(project).await;
        place.create(1, None, "Payments").await.unwrap();
        place.write(11, None, "document").await.unwrap();
        place.create(2, None, "API").await.unwrap();
        place.write(12, None, "document").await.unwrap();
        // What is new comes last.
        assert_eq!(place.order(None).await, [1, 11, 2, 12].map(id));

        place.move_before(12, None, 1).await;
        place.move_before(1, None, 2).await;
        assert_eq!(place.order(None).await, [12, 11, 1, 2].map(id));
        place.move_before(11, None, 11).await;
        assert_eq!(place.order(None).await, [12, 11, 1, 2].map(id));

        place.move_item(11, Some(2)).await.unwrap();
        place.move_before(12, Some(2), 11).await;
        place.move_before(1, Some(2), 11).await;
        assert_eq!(place.order(Some(2)).await, [12, 1, 11].map(id));
        // What it would go before is somewhere else.
        place.move_before(12, None, 11).await;
        assert_eq!(place.order(None).await, [2, 12].map(id));
        assert_eq!(place.order(Some(2)).await, [1, 11].map(id));
    }
}

#[tokio::test]
async fn should_leave_what_was_in_a_deleted_folder_in_its_place() {
    let place = Place::project().await;
    place.write(11, None, "document").await.unwrap();
    place.create(1, None, "Payments").await.unwrap();
    place.write(12, None, "document").await.unwrap();
    place.create(2, Some(1), "API").await.unwrap();
    place.write(13, Some(1), "document").await.unwrap();
    place.move_before(13, Some(1), 2).await;

    place.delete(1, 1).await.unwrap();

    assert_eq!(place.order(None).await, [11, 13, 2, 12].map(id));
}

#[tokio::test]
async fn should_sort_what_is_in_a_folder_by_name() {
    let place = Place::personal().await;
    place.write(11, None, "scratch").await.unwrap();
    place.write(12, None, "document").await.unwrap();
    for (folder, name) in [(1, "Part 10"), (2, "part 9"), (3, "Archive")] {
        place.create(folder, None, name).await.unwrap();
    }
    place.create(4, Some(1), "Second").await.unwrap();
    place.create(5, Some(1), "First").await.unwrap();

    place.sort(None).await.unwrap();

    // The scratch stays where it is, and so does what is in a folder.
    assert_eq!(place.order(None).await, [11, 3, 2, 1, 12].map(id));
    assert_eq!(place.order(Some(1)).await, [4, 5].map(id));
    place.sort(Some(1)).await.unwrap();
    assert_eq!(place.order(Some(1)).await, [5, 4].map(id));
    assert_eq!(place.sort(Some(9)).await, Err(RecordError::FolderNotFound));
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
    place.write(11, Some(2), "document").await.unwrap();
    place.write(12, Some(3), "document").await.unwrap();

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
    let place = Place::personal().await;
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
async fn should_refuse_one_folder_too_many() {
    let place = Place::project().await;
    for number in 0..MOST_FOLDERS {
        let name = format!("Folder {number}");
        place.create(number, None, &name).await.unwrap();
    }

    assert_eq!(
        place.create(MOST_FOLDERS, None, "One more").await,
        Err(RecordError::TooManyFolders)
    );
}
