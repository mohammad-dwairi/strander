//! The person's projects.

use rover_core::projects::{Project, ProjectDetails, Projects};
use rover_core::values::Id;
use serde::Deserialize;
use tauri::State;
use ts_rs::TS;

use super::arguments::{Checked, NoArguments};
use super::error::CommandError;

/// A project to create. The page makes the id and keeps it for "Try again", so one intent makes one project.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewProject {
    #[ts(type = "string")]
    id: Id,
    details: ProjectDetails,
}

/// New details for a project, and the revision they were written on.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ProjectChange {
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    details: ProjectDetails,
}

/// A project to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ProjectDeletion {
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Every project, the oldest first.
#[tauri::command]
pub async fn list_projects(
    projects: State<'_, Projects>,
    args: Checked<NoArguments>,
) -> Result<Vec<Project>, CommandError> {
    let Checked(NoArguments {}) = args;
    Ok(projects.list().await?)
}

/// Creates a project, or gives the one that has the id already.
#[tauri::command]
pub async fn create_project(
    projects: State<'_, Projects>,
    args: Checked<NewProject>,
) -> Result<Project, CommandError> {
    let Checked(NewProject { id, details }) = args;
    Ok(projects.create(id, details).await?)
}

/// Replaces the details of a project.
#[tauri::command]
pub async fn change_project(
    projects: State<'_, Projects>,
    args: Checked<ProjectChange>,
) -> Result<Project, CommandError> {
    let Checked(ProjectChange {
        id,
        revision,
        details,
    }) = args;
    Ok(projects.change(id, revision, details).await?)
}

/// Deletes a project for good.
#[tauri::command]
pub async fn delete_project(
    projects: State<'_, Projects>,
    args: Checked<ProjectDeletion>,
) -> Result<(), CommandError> {
    let Checked(ProjectDeletion { id, revision }) = args;
    Ok(projects.delete(id, revision).await?)
}
