//! The first shape of the file: projects without a workspace, whose goals could have a number to reach.

use serde::Deserialize;
use serde::de::IgnoredAny;
use time::OffsetDateTime;

use crate::foundation::values::{Id, Line};
use crate::records::places::project::{self, Colour, ProjectDetails};
use crate::records::places::workspace::Workspace;

/// The name of the workspace that the projects are put into. The person can change it.
const WORKSPACE_NAME: &str = "My workspace";

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Document {
    #[serde(rename = "version")]
    _version: u64,
    projects: Vec<Project>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Project {
    id: Id,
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
    goal: Goal,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Goal {
    statement: Line<200>,
    /// The number to reach, which a project does not have any more.
    #[serde(rename = "measure")]
    _measure: IgnoredAny,
}

impl Document {
    /// Puts every project into one workspace, with its goal as the description. Its id is that of the oldest project.
    pub(super) fn upgrade(self) -> (Vec<Workspace>, Vec<project::Project>) {
        let Some(oldest) = self.projects.first() else {
            return (vec![], vec![]);
        };
        let workspace = Workspace {
            id: oldest.id,
            revision: 1,
            name: Line::parse(WORKSPACE_NAME).expect("the name is a line"),
            is_personal: false,
            created_at: oldest.created_at,
            updated_at: oldest.created_at,
        };
        let projects = (self.projects.into_iter())
            .map(|project| project::Project {
                id: project.id,
                workspace_id: workspace.id,
                revision: project.revision,
                colour: project.colour,
                details: ProjectDetails {
                    name: project.details.name,
                    description: project.details.goal.statement.into(),
                },
                created_at: project.created_at,
                updated_at: project.updated_at,
            })
            .collect();
        (vec![workspace], projects)
    }
}
