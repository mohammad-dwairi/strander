//! What a person keeps in Rover: workspaces, in each its projects, and in each project its items: plans and notes. A
//! workspace has items of its own too: the notes that belong to no project, and scratches.
//!
//! [`Records`] is the only way to them, and its functions are what a service would offer: each is async, a new record's
//! id comes from the caller, a change names the revision it was made on, and whatever is in a workspace is reached
//! through the id of that workspace. Today they keep everything in files on the Mac: the workspaces and the projects in one,
//! and the items of each project, and those of each workspace, in one of its own. A service takes their place behind the same functions.

mod file;
mod item;
mod model;

use std::path::Path;
use std::sync::Arc;

use tokio::task;

use crate::local::LocalError;
use crate::values::{Id, Line};
use file::RecordsFile;
pub use item::{
    Content, Decision, Item, ItemDetails, ItemKind, ItemSummary, Note, Part, PartState, Plan,
    Scratch, Section,
};
pub use model::{Colour, LastSaved, Project, ProjectDetails, Workspace};

/// The most workspaces Rover keeps.
pub const MOST_WORKSPACES: usize = 50;
/// The most projects a workspace has, so that its list stays quick to read and to draw.
pub const MOST_PROJECTS: usize = 500;

/// The most items a project has, and a workspace of its own, because each change writes all of them.
pub const MOST_ITEMS: usize = 500;

/// The person's records. Clones share them.
#[derive(Debug, Clone)]
pub struct Records(Arc<RecordsFile>);

impl Records {
    /// The records kept in `data_folder`, which the first write creates. Nothing is read until a call.
    pub fn new(data_folder: &Path) -> Self {
        Self(Arc::new(RecordsFile::new(data_folder)))
    }

    /// Every workspace, the oldest first.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn list_workspaces(&self) -> Result<Vec<Workspace>, RecordError> {
        self.on_disk(RecordsFile::list_workspaces).await
    }

    /// Creates the workspace `id`. A second call with the same id gives the workspace that is there, so a call whose
    /// answer was lost can be made again.
    ///
    /// # Errors
    ///
    /// Fails when there are [`MOST_WORKSPACES`] already, and when the records cannot be read or written.
    pub async fn create_workspace(&self, id: Id, name: Line<80>) -> Result<Workspace, RecordError> {
        self.on_disk(move |file| file.create_workspace(id, name))
            .await
    }

    /// Gives the workspace `id` another name, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the workspace is gone or was changed since, and when the records cannot be read or written.
    pub async fn change_workspace(
        &self,
        id: Id,
        revision: u32,
        name: Line<80>,
    ) -> Result<Workspace, RecordError> {
        self.on_disk(move |file| file.change_workspace(id, revision, name))
            .await
    }

    /// When an item of `workspace` was last saved, of any of its projects or of the workspace itself. A link and a
    /// deletion count too. The dates of the workspace and of its projects are in these.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn last_saved(&self, workspace: Id) -> Result<LastSaved, RecordError> {
        self.on_disk(move |file| file.last_saved(workspace)).await
    }

    /// Every project of `workspace`, the oldest first.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_projects(&self, workspace: Id) -> Result<Vec<Project>, RecordError> {
        self.on_disk(move |file| file.list_projects(workspace))
            .await
    }

    /// Creates the project `id` in `workspace`. A second call with the same ids gives the project that is there.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist or has [`MOST_PROJECTS`] already, when another workspace has a project of
    /// that id, and when the records cannot be read or written.
    pub async fn create_project(
        &self,
        workspace: Id,
        id: Id,
        details: ProjectDetails,
    ) -> Result<Project, RecordError> {
        self.on_disk(move |file| file.create_project(workspace, id, details))
            .await
    }

    /// Replaces the details of the project `id` of `workspace`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, when the project is not in it or was changed since, and when the records
    /// cannot be read or written.
    pub async fn change_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ProjectDetails,
    ) -> Result<Project, RecordError> {
        self.on_disk(move |file| file.change_project(workspace, id, revision, details))
            .await
    }

    /// Deletes the project `id` of `workspace` and its items for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_project`] does.
    pub async fn delete_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |file| file.delete_project(workspace, id, revision))
            .await
    }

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
        self.on_disk(move |file| file.list_items(workspace, project))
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
        self.on_disk(move |file| file.read_item(workspace, project, id))
            .await
    }

    /// Creates the item `id`. A project has plans and notes, and a workspace itself notes and scratches. A second call with the same ids gives the item that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, when the place has [`MOST_ITEMS`] already or has no items of that kind, and
    /// when the records cannot be read or written.
    pub async fn create_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |file| file.create_item(workspace, project, id, details))
            .await
    }

    /// Replaces what the item `id` says, when it still is at `revision`. A plan stays a plan, and a note a note.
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
        self.on_disk(move |file| file.change_item(workspace, project, id, revision, details))
            .await
    }

    /// Deletes the item `id` and its links for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, when the item was changed since, and when the records
    /// cannot be read or written.
    pub async fn delete_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |file| file.delete_item(workspace, project, id, revision))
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
        self.on_disk(move |file| file.link_items(workspace, project, one, other))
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
        self.on_disk(move |file| file.unlink_items(workspace, project, one, other))
            .await
    }

    /// Runs `work` on the blocking pool, because it waits for the disk.
    async fn on_disk<T: Send + 'static>(
        &self,
        work: impl FnOnce(&RecordsFile) -> Result<T, RecordError> + Send + 'static,
    ) -> Result<T, RecordError> {
        let file = Arc::clone(&self.0);
        task::spawn_blocking(move || work(&file))
            .await
            .map_err(|error| RecordError::Storage(error.to_string()))?
    }
}

/// Why something could not be done with the records.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum RecordError {
    #[error("The workspace does not exist.")]
    WorkspaceNotFound,
    #[error("The workspace was changed since it was read.")]
    WorkspaceChanged,
    #[error("There are {MOST_WORKSPACES} workspaces already.")]
    TooManyWorkspaces,
    #[error("The project does not exist in this workspace.")]
    ProjectNotFound,
    #[error("The project was changed since it was read.")]
    ProjectChanged,
    #[error("The workspace has {MOST_PROJECTS} projects already.")]
    TooManyProjects,
    #[error("The item does not exist in this place.")]
    ItemNotFound,
    #[error("The item was changed since it was read.")]
    ItemChanged,
    #[error("An item keeps its kind.")]
    ItemOfOtherKind,
    #[error("A project has no scratches, and a workspace itself has no plans.")]
    ItemElsewhere,
    #[error("An item cannot be linked to itself.")]
    LinkToItself,
    #[error("There are {MOST_ITEMS} items in this place already.")]
    TooManyItems,
    #[error("The file of these items is damaged: {0}")]
    ItemsDamaged(String),
    #[error("A newer version of Rover wrote the records.")]
    NewerVersion,
    #[error("The file of the records is damaged: {0}")]
    Damaged(String),
    #[error("The records could not be read or written: {0}")]
    Storage(String),
}

impl From<LocalError> for RecordError {
    fn from(error: LocalError) -> Self {
        match error {
            LocalError::NewerVersion => Self::NewerVersion,
            LocalError::Damaged(place) => Self::Damaged(place),
            LocalError::Io(error) => Self::Storage(error.to_string()),
        }
    }
}
