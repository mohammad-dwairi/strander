use super::{Colour, Project, ProjectDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::Records;

impl Records {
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
    /// Fails when the workspace does not exist or has [`MOST_PROJECTS`](super::MOST_PROJECTS) already, when another workspace has a project of
    /// that id, and when the records cannot be read or written.
    pub async fn create_project(
        &self,
        workspace: Id,
        id: Id,
        details: ProjectDetails,
        colour: Colour,
    ) -> Result<Project, RecordError> {
        self.on_disk(move |store| store.create_project(workspace, id, details, colour))
            .await
    }

    /// Replaces the details and the colour of the project `id` of `workspace`, when it still is at `revision`.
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
        colour: Colour,
    ) -> Result<Project, RecordError> {
        self.on_disk(move |store| store.change_project(workspace, id, revision, details, colour))
            .await
    }
}
