//! The projects of a workspace.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{Colour, Project, ProjectDetails, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// The workspace whose projects are read.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ProjectsOfWorkspace {
    #[ts(type = "string")]
    workspace_id: Id,
}

/// A project to create. The page makes the id and keeps it for "Try again", so one intent makes one project.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    id: Id,
    details: ProjectDetails,
    /// Without one it has the first.
    #[ts(optional)]
    colour: Option<Colour>,
}

/// New details and the colour for a project, and the revision they were chosen on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ProjectChange {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: ProjectDetails,
    colour: Colour,
}

/// A project to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ProjectDeletion {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every project of a workspace, the oldest first.
#[tauri::command]
pub async fn list_projects(
    records: State<'_, Records>,
    args: Checked<ProjectsOfWorkspace>,
) -> Result<Vec<Project>, CommandError> {
    let Checked(ProjectsOfWorkspace { workspace_id }) = args;
    Ok(records.list_projects(workspace_id).await?)
}

/// Creates a project, or gives the one that has the id already.
#[tauri::command]
pub async fn create_project(
    records: State<'_, Records>,
    args: Checked<NewProject>,
) -> Result<Project, CommandError> {
    let Checked(NewProject {
        workspace_id,
        id,
        details,
        colour,
    }) = args;
    let colour = colour.unwrap_or(Colour::FIRST);
    Ok(records
        .create_project(workspace_id, id, details, colour)
        .await?)
}

/// Replaces the details and the colour of a project.
#[tauri::command]
pub async fn change_project(
    records: State<'_, Records>,
    args: Checked<ProjectChange>,
) -> Result<Project, CommandError> {
    let Checked(ProjectChange {
        workspace_id,
        id,
        revision,
        details,
        colour,
    }) = args;
    Ok(records
        .change_project(workspace_id, id, revision, details, colour)
        .await?)
}

/// Deletes a project for good.
#[tauri::command]
pub async fn delete_project(
    records: State<'_, Records>,
    args: Checked<ProjectDeletion>,
) -> Result<(), CommandError> {
    let Checked(ProjectDeletion {
        workspace_id,
        id,
        revision,
    }) = args;
    Ok(records.delete_project(workspace_id, id, revision).await?)
}
