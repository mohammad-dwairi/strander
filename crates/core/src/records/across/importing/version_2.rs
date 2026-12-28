//! The second shape of the file: workspaces, and projects with a goal of one sentence.

use serde::Deserialize;
use time::OffsetDateTime;

use crate::foundation::values::{Id, Line};
use crate::records::places::project::{self, Colour, ProjectDetails};
use crate::records::places::workspace::Workspace;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Document {
    #[serde(rename = "version")]
    _version: u64,
    workspaces: Vec<Workspace>,
    projects: Vec<Project>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Project {
    id: Id,
    workspace_id: Id,
    revision: u32,
    colour: Colour,
    details: Details,
    #[serde(with = "time::serde::rfc3339")]
    created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    updated_at: OffsetDateTime,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Details {
    name: Line<80>,
    goal: Line<200>,
}

impl Document {
    /// Makes each goal the description of its project.
    pub(super) fn upgrade(self) -> (Vec<Workspace>, Vec<project::Project>) {
        let projects = (self.projects.into_iter())
            .map(|project| project::Project {
                id: project.id,
                workspace_id: project.workspace_id,
                revision: project.revision,
                colour: project.colour,
                details: ProjectDetails {
                    name: project.details.name,
                    description: project.details.goal.into(),
                },
                created_at: project.created_at,
                updated_at: project.updated_at,
            })
            .collect();
        (self.workspaces, projects)
    }
}
