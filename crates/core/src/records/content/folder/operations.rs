use super::Folder;
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// Every folder of the place, at any depth, the oldest first. Each names the one that it is in.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::list_items`] does.
    pub async fn list_folders(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Folder>, RecordError> {
        self.on_disk(move |store| store.list_folders(workspace, project))
            .await
    }

    /// Creates the folder `id` in `parent`, or at the top level without one. A second call with the same ids gives the
    /// folder that is there. One that is in another place is not found.
    ///
    /// # Errors
    ///
    /// Fails when the project or the parent in it does not exist, when the parent has a folder of that name, when the
    /// place has [`MOST_FOLDERS`](super::MOST_FOLDERS) already, and when the records cannot be read or written.
    pub async fn create_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        parent: Option<Id>,
        name: Line<80>,
    ) -> Result<Folder, RecordError> {
        self.on_disk(move |store| store.create_folder(workspace, project, id, parent, name))
            .await
    }

    /// Gives the folder `id` another name, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, when the folder was renamed since, when another one
    /// beside it has the name, and when the records cannot be read or written.
    pub async fn change_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        name: Line<80>,
    ) -> Result<Folder, RecordError> {
        self.on_disk(move |store| store.change_folder(workspace, project, id, revision, name))
            .await
    }

    /// Puts the folder `id`, with all that is in it, into `parent`, or at the top level without one, before `before` as
    /// [`Records::move_item`] does. Its revision stays, and the last move wins.
    ///
    /// # Errors
    ///
    /// Fails when the project or one of the folders in it does not exist, when `parent` is the folder or is in it, when
    /// `parent` has a folder of that name, and when the records cannot be read or written.
    pub async fn move_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        parent: Option<Id>,
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.move_folder(workspace, project, id, parent, before))
            .await
    }

    /// Deletes the folder `id`, when it still is at `revision`. Nothing that is written goes with it: what is in it
    /// moves to where the folder was.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, when the folder was renamed since, when a folder in
    /// it has the name of one beside it, and when the records cannot be read or written.
    pub async fn delete_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_folder(workspace, project, id, revision))
            .await
    }

    /// Puts what is in the folder `id`, or at the top level without one, into the order of its names, the folders first.
    /// What is in an inner folder keeps its order, and so do the scratches of a workspace.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, and when the records cannot be read or written.
    pub async fn sort_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Option<Id>,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.sort_folder(workspace, project, id))
            .await
    }
}
