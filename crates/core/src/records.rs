//! What a person keeps in Rover: workspaces, and in each its projects.
//!
//! [`Records`] is the only way to them, and its functions are what a service would offer: each is async, a new record's
//! id comes from the caller, a change names the revision it was made on, and whatever is in a workspace is reached
//! through the id of that workspace. Today they keep everything in one file on the Mac. A service takes the file's place
//! behind the same functions.

mod file;
mod model;

use std::path::Path;
use std::sync::Arc;

use tokio::task;

use crate::local::LocalError;
use crate::values::{Id, Line};
use file::RecordsFile;
pub use model::{Colour, Project, ProjectDetails, Workspace};

/// The most workspaces Rover keeps.
pub const MOST_WORKSPACES: usize = 50;
/// The most projects a workspace has, so that its list stays quick to read and to draw.
pub const MOST_PROJECTS: usize = 500;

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

    /// Deletes the project `id` of `workspace` for good, when it still is at `revision`.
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
