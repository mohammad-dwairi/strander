use super::{Item, ItemDetails, ItemSummary, RecentItem, TourOfPullRequest};
use crate::foundation::values::{GitHubRepository, Id};
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Every item of the project `project` of `workspace`, or of the workspace itself without a project, the oldest first
    /// and without what is written in it. The other functions on items name their place the same way.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_items(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<ItemSummary>, RecordError> {
        self.on_disk(move |store| store.list_items(workspace, project))
            .await
    }

    /// The `most` items that were changed last, the last one first: those of `project`, or without one those of
    /// `workspace` wherever they are in it.
    ///
    /// # Errors
    ///
    /// Fails when the workspace or the project in it does not exist, and when the records cannot be read.
    pub async fn list_recent_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        most: usize,
    ) -> Result<Vec<RecentItem>, RecordError> {
        self.on_disk(move |store| store.list_recent_items(workspace, project, most))
            .await
    }

    /// The tours of the project that lead through a pull request, the one that was changed last first.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_tours_of_pull_request(
        &self,
        workspace: Id,
        project: Id,
        repository: GitHubRepository,
        number: u32,
    ) -> Result<Vec<TourOfPullRequest>, RecordError> {
        self.on_disk(move |store| {
            store.list_tours_of_pull_request(workspace, project, &repository, number)
        })
        .await
    }

    /// The item `id`, whole.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, and when the records cannot be read.
    pub async fn read_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |store| store.read_item(workspace, project, id))
            .await
    }

    /// Creates the item `id` in `folder`, or at the top level without one. Every place has all kinds but
    /// scratches, which are in Personal itself, and tours, which are in projects. A second call with the same ids gives the item that is there. One that is in
    /// another place is not found.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, when the place has [`MOST_ITEMS`](super::MOST_ITEMS) already or has no items
    /// of that kind, when a scratch is given a folder, and when the records cannot be read or written.
    pub async fn create_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        folder: Option<Id>,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |store| store.create_item(workspace, project, id, folder, details))
            .await
    }

    /// Replaces what the item `id` says, when it still is at `revision`. A document stays a document, and a canvas a canvas.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, when the item was changed since or is of another kind,
    /// and when the records cannot be read or written.
    pub async fn change_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |store| store.change_item(workspace, project, id, revision, details))
            .await
    }

    /// Links two items of one place to each other. A link has no direction, belongs to neither item and changes the
    /// revision of none. Two that are linked stay so.
    ///
    /// # Errors
    ///
    /// Fails when the project or one of the items in it does not exist, when both are the same, and when the records
    /// cannot be read or written.
    pub async fn link_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.link_items(workspace, project, one, other))
            .await
    }

    /// Takes away the link between two items, if there is one.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, and when the records cannot be read or written.
    pub async fn unlink_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.unlink_items(workspace, project, one, other))
            .await
    }

    /// Puts the item `id` into `folder`, or at the top level without one: right before the folder or item `before` there,
    /// or after everything without one or when it is somewhere else by now. Where an item is says nothing of what is
    /// written in it, so its revision and its links stay, and the last move wins.
    ///
    /// # Errors
    ///
    /// Fails when the project, or the item or the folder in it, does not exist, when a scratch is given a folder, and
    /// when the records cannot be read or written.
    pub async fn move_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        folder: Option<Id>,
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.move_item(workspace, project, id, folder, before))
            .await
    }
}
