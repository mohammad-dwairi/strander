//! What a person keeps in Strander: workspaces, in each its projects, and in each project its items: plans and documents.
//! A workspace has items of its own too, the plans and documents that belong to no project and scratches, and reminders.
//!
//! [`Records`] is the only way to them, and its functions are what a service would offer: each is async, a new record's
//! id comes from the caller, a change names the revision it was made on, and whatever is in a workspace is reached
//! through the id of that workspace. Today a database on the Mac is behind them, which also keeps what was changed, by
//! whom and when. A service takes its place behind the same functions.

mod canvas;
mod codebase;
mod folder;
mod item;
mod model;
mod reminder;
mod store;

use std::path::Path;
use std::sync::Arc;

use tokio::task;

use crate::local::LocalError;
use crate::values::{Id, Line};
pub use canvas::{
    Background, Bend, Canvas, CanvasColour, CanvasEdge, CanvasNode, GroupNode, ItemNode, LineEnd,
    LineStyle, PageNode, Paper, Shape, ShapeNode, Side, TextNode,
};
pub use codebase::{Codebase, CodebaseFolder};
pub use folder::Folder;
pub use item::{
    Content, Decision, Document, Item, ItemDetails, ItemKind, ItemSummary, Part, PartState, Plan,
    RecentItem, Scratch, Screens, Section,
};
pub use model::{Colour, LastSaved, Project, ProjectDetails, Workspace};
pub use reminder::{Reminder, ReminderDetails};
use store::Store;

/// The most workspaces Strander keeps.
pub const MOST_WORKSPACES: usize = 50;
/// The most projects a workspace has, so that its list stays quick to read and to draw.
pub const MOST_PROJECTS: usize = 500;

/// The most items a project has, and a workspace of its own, so that its contents stay quick to read and to draw.
pub const MOST_ITEMS: usize = 500;
/// The most folders a project has.
pub const MOST_FOLDERS: usize = 200;
/// The most codebases a project has.
pub const MOST_CODEBASES: usize = 50;
/// The most reminders a workspace has, with the ones that are done.
pub const MOST_REMINDERS: usize = 500;

/// The person's records. Clones share them.
#[derive(Debug, Clone)]
pub struct Records(Arc<Store>);

impl Records {
    /// The records kept in `data_folder`, which the first call creates. Nothing is read until then.
    pub fn new(data_folder: &Path) -> Self {
        Self(Arc::new(Store::new(data_folder, None)))
    }

    /// The same, but when there are none yet the first call copies those that Strander kept in `former_folder` while it was
    /// called Rover.
    pub fn new_or_from(data_folder: &Path, former_folder: &Path) -> Self {
        Self(Arc::new(Store::new(data_folder, Some(former_folder))))
    }

    /// Every workspace, the oldest first.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn list_workspaces(&self) -> Result<Vec<Workspace>, RecordError> {
        self.on_disk(Store::list_workspaces).await
    }

    /// Creates the workspace `id`. A second call with the same id gives the workspace that is there, so a call whose
    /// answer was lost can be made again.
    ///
    /// # Errors
    ///
    /// Fails when there are [`MOST_WORKSPACES`] already, and when the records cannot be read or written.
    pub async fn create_workspace(&self, id: Id, name: Line<80>) -> Result<Workspace, RecordError> {
        self.on_disk(move |store| store.create_workspace(id, name))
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
        self.on_disk(move |store| store.change_workspace(id, revision, name))
            .await
    }

    /// When an item of `workspace` was last saved, of any of its projects or of the workspace itself, or a reminder. A link
    /// and a deletion count too. The dates of the workspace and of its projects are in these.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn last_saved(&self, workspace: Id) -> Result<LastSaved, RecordError> {
        self.on_disk(move |store| store.last_saved(workspace)).await
    }

    /// Every project of `workspace`, the oldest first.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_projects(&self, workspace: Id) -> Result<Vec<Project>, RecordError> {
        self.on_disk(move |store| store.list_projects(workspace))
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
        self.on_disk(move |store| store.create_project(workspace, id, details))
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
        self.on_disk(move |store| store.change_project(workspace, id, revision, details))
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
        self.on_disk(move |store| store.delete_project(workspace, id, revision))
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
        self.on_disk(move |store| store.list_items(workspace, project))
            .await
    }

    /// The `most` items of `workspace` that were changed last, of any of its projects and of the workspace itself, the
    /// last one first.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_recent_items(
        &self,
        workspace: Id,
        most: usize,
    ) -> Result<Vec<RecentItem>, RecordError> {
        self.on_disk(move |store| store.list_recent_items(workspace, most))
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

    /// Creates the item `id` in `folder`, or at the top level without one. A project has plans and documents, and a
    /// workspace itself has scratches too. A second call with the same ids gives the item that is there. One that is in
    /// another place is not found.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, when the place has [`MOST_ITEMS`] already or has no items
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

    /// Replaces what the item `id` says, when it still is at `revision`. A plan stays a plan, and a document a document.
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
        self.on_disk(move |store| store.delete_item(workspace, project, id, revision))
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
    /// place has [`MOST_FOLDERS`] already, and when the records cannot be read or written.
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

    /// Every reminder of `workspace`, the oldest first, with the ones that are done.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_reminders(&self, workspace: Id) -> Result<Vec<Reminder>, RecordError> {
        self.on_disk(move |store| store.list_reminders(workspace))
            .await
    }

    /// Creates the reminder `id`. A second call with the same ids gives the reminder that is there. When there are
    /// [`MOST_REMINDERS`], the one that was done first goes for it.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, when it has [`MOST_REMINDERS`] of which none is done, and when the
    /// records cannot be read or written.
    pub async fn create_reminder(
        &self,
        workspace: Id,
        id: Id,
        details: ReminderDetails,
    ) -> Result<Reminder, RecordError> {
        self.on_disk(move |store| store.create_reminder(workspace, id, details))
            .await
    }

    /// Replaces what the reminder `id` says and whether it is done, when it still is at `revision`. One that stays done
    /// keeps the moment.
    ///
    /// # Errors
    ///
    /// Fails when the reminder does not exist in the workspace or was changed since, and when the records cannot be read
    /// or written.
    pub async fn change_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ReminderDetails,
        is_done: bool,
    ) -> Result<Reminder, RecordError> {
        self.on_disk(move |store| store.change_reminder(workspace, id, revision, details, is_done))
            .await
    }

    /// Deletes the reminder `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_reminder`] does.
    pub async fn delete_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_reminder(workspace, id, revision))
            .await
    }

    /// Every codebase of `project`, the one that was linked first at the start.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_codebases(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<Codebase>, RecordError> {
        self.on_disk(move |store| store.list_codebases(workspace, project))
            .await
    }

    /// The codebase `id` of `project`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read.
    pub async fn read_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.read_codebase(workspace, project, id))
            .await
    }

    /// Links `folder` to `project` as the codebase `id`. A second call with the same ids gives the codebase that is there.
    /// Another project can have the same folder.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, has [`MOST_CODEBASES`] already or has that folder, and when the records
    /// cannot be read or written.
    pub async fn link_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        folder: CodebaseFolder,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.link_codebase(workspace, project, id, folder))
            .await
    }

    /// Takes the codebase `id` out of `project`, if it is there. Its folder stays as it is.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, and when the records cannot be read or written.
    pub async fn unlink_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.unlink_codebase(workspace, project, id))
            .await
    }

    /// Runs `work` on the blocking pool, because it waits for the disk.
    async fn on_disk<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Store) -> Result<T, RecordError> + Send + 'static,
    ) -> Result<T, RecordError> {
        let store = Arc::clone(&self.0);
        task::spawn_blocking(move || work(&store))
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
    #[error("A project has no scratches.")]
    ItemElsewhere,
    #[error("A scratch is in no folder.")]
    ScratchInFolder,
    #[error("The folder does not exist in this place.")]
    FolderNotFound,
    #[error("The folder was renamed since it was read.")]
    FolderChanged,
    #[error("Another folder there has that name.")]
    FolderNameTaken,
    #[error("A folder cannot be in itself.")]
    FolderInItself,
    #[error("There are {MOST_FOLDERS} folders here already.")]
    TooManyFolders,
    #[error("An item cannot be linked to itself.")]
    LinkToItself,
    #[error("There are {MOST_ITEMS} items in this place already.")]
    TooManyItems,
    #[error("A file of items that an older Strander wrote is damaged: {0}")]
    ItemsDamaged(String),
    #[error("The reminder does not exist in this workspace.")]
    ReminderNotFound,
    #[error("The reminder was changed since it was read.")]
    ReminderChanged,
    #[error("There are {MOST_REMINDERS} reminders already.")]
    TooManyReminders,
    #[error("A file of reminders that an older Strander wrote is damaged: {0}")]
    RemindersDamaged(String),
    #[error("The codebase does not exist in this project.")]
    CodebaseNotFound,
    #[error("The project has that folder already.")]
    CodebaseLinked,
    #[error(
        "The folder is the home folder, has it in it, or is one of Strander's own or of Git's."
    )]
    CodebaseTooWide,
    #[error("There is no such folder.")]
    NoCodebase,
    #[error("The project has {MOST_CODEBASES} codebases already.")]
    TooManyCodebases,
    #[error("A newer version of Strander wrote the records.")]
    NewerVersion,
    #[error("The records are damaged: {0}")]
    Damaged(String),
    #[error(
        "The records could not be brought to this version of Strander, and are as they were: {0}"
    )]
    UpdateFailed(String),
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
