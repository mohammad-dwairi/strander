use super::{Codebase, CodebaseFolder};
use crate::foundation::values::{GitHubRepository, Id};
use crate::records::RecordError;
use crate::records::Records;

impl Records {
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
    /// Fails when the project does not exist, has [`MOST_CODEBASES`](super::MOST_CODEBASES) already or has that folder, and when the records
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

    /// Lets Strander read the worktrees of the repository in the codebase `id`, or not any more.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read or written.
    pub async fn allow_worktrees(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        is_allowed: bool,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.allow_worktrees(workspace, project, id, is_allowed))
            .await
    }

    /// Lets Strander read the pull requests of one repository on GitHub for the codebase `id`, or none any more.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read or written.
    pub async fn allow_pull_requests(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        of: Option<GitHubRepository>,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.allow_pull_requests(workspace, project, id, of))
            .await
    }
}
