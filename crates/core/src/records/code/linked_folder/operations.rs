use super::LinkedFolder;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;
use crate::records::code::folder_on_mac::FolderOnMac;

impl Records {
    /// Every linked folder of `project`, the one that was linked first at the start.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_linked_folders(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<LinkedFolder>, RecordError> {
        self.on_disk(move |store| store.list_linked_folders(workspace, project))
            .await
    }

    /// The linked folder `id` of `project`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, and when the records cannot be read.
    pub async fn read_linked_folder(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<LinkedFolder, RecordError> {
        self.on_disk(move |store| store.read_linked_folder(workspace, project, id))
            .await
    }

    /// Where the codebase or the linked folder `id` of `project` is, for its files, with which both do the same.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist or has neither, and when the records cannot be read.
    pub async fn read_folder_on_mac(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<FolderOnMac, RecordError> {
        self.on_disk(move |store| store.read_folder_on_mac(workspace, project, id))
            .await
    }

    /// Links `folder` to `project` as the linked folder `id`. A second call with the same ids gives the one that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, has [`MOST_LINKED_FOLDERS`](super::MOST_LINKED_FOLDERS) already or has that
    /// folder, also as a codebase, and when the records cannot be read or written.
    pub async fn link_folder(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        folder: FolderOnMac,
    ) -> Result<LinkedFolder, RecordError> {
        self.on_disk(move |store| store.link_folder(workspace, project, id, folder))
            .await
    }
}
