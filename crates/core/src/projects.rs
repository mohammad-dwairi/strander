//! The person's projects, each with exactly one goal.
//!
//! [`Projects`] is the only way to them, and its functions are what a service would offer: each is async, a new record's
//! id comes from the caller, and a change names the revision it was made on. Today they keep the projects in one file on
//! the Mac. A service takes the file's place behind the same functions.

mod file;
mod model;

use std::path::Path;
use std::sync::Arc;

use tokio::task;

use crate::local::LocalError;
use crate::values::Id;
use file::ProjectsFile;
pub use model::{Colour, Goal, Measure, Project, ProjectDetails};

/// The most projects Rover keeps, so that the list stays quick to read and to draw.
pub const MOST_PROJECTS: usize = 500;

/// The person's projects. Clones share them.
#[derive(Debug, Clone)]
pub struct Projects(Arc<ProjectsFile>);

impl Projects {
    /// The projects kept in `data_folder`, which the first write creates. Nothing is read until a call.
    pub fn new(data_folder: &Path) -> Self {
        Self(Arc::new(ProjectsFile::new(data_folder)))
    }

    /// Every project, the oldest first.
    ///
    /// # Errors
    ///
    /// Fails when the projects cannot be read.
    pub async fn list(&self) -> Result<Vec<Project>, ProjectError> {
        self.on_disk(ProjectsFile::list).await
    }

    /// Creates the project `id`. A second call with the same id gives the project that is there, so a call whose answer
    /// was lost can be made again.
    ///
    /// # Errors
    ///
    /// Fails when there are [`MOST_PROJECTS`] already, and when the projects cannot be read or written.
    pub async fn create(&self, id: Id, details: ProjectDetails) -> Result<Project, ProjectError> {
        self.on_disk(move |file| file.create(id, details)).await
    }

    /// Replaces the details of the project `id`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project is gone or was changed since, and when the projects cannot be read or written.
    pub async fn change(
        &self,
        id: Id,
        revision: u32,
        details: ProjectDetails,
    ) -> Result<Project, ProjectError> {
        self.on_disk(move |file| file.change(id, revision, details))
            .await
    }

    /// Deletes the project `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project is gone or was changed since, and when the projects cannot be read or written.
    pub async fn delete(&self, id: Id, revision: u32) -> Result<(), ProjectError> {
        self.on_disk(move |file| file.delete(id, revision)).await
    }

    /// Runs `work` on the blocking pool, because it waits for the disk.
    async fn on_disk<T: Send + 'static>(
        &self,
        work: impl FnOnce(&ProjectsFile) -> Result<T, ProjectError> + Send + 'static,
    ) -> Result<T, ProjectError> {
        let file = Arc::clone(&self.0);
        task::spawn_blocking(move || work(&file))
            .await
            .map_err(|error| ProjectError::Storage(error.to_string()))?
    }
}

/// Why something could not be done with the projects.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum ProjectError {
    #[error("The project does not exist.")]
    NotFound,
    #[error("The project was changed since it was read.")]
    Changed,
    #[error("There are {MOST_PROJECTS} projects already.")]
    TooMany,
    #[error("A newer version of Rover wrote the projects.")]
    NewerVersion,
    #[error("The file of the projects is damaged: {0}")]
    Damaged(String),
    #[error("The projects could not be read or written: {0}")]
    Storage(String),
}

impl From<LocalError> for ProjectError {
    fn from(error: LocalError) -> Self {
        match error {
            LocalError::NewerVersion => Self::NewerVersion,
            LocalError::Damaged(place) => Self::Damaged(place),
            LocalError::Io(error) => Self::Storage(error.to_string()),
        }
    }
}
