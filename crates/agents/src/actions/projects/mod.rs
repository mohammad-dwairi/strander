//! The projects, with the workspaces that they are in.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::{Id, Text};
use strander_core::records::{
    ActivityOfPlace, Colour, Project, ProjectDetails, RecordError, Records, Workspace,
};

use super::done::Done;
use super::given::{line, text};
use super::places::{self, KEPT_BACK, WorkPlace};
use super::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateProject {
    /// The id of the workspace it goes into.
    pub(super) workspace: String,
    /// Its name, in one line of at most 80 characters.
    pub(super) name: String,
    /// What it is about, as plain text of at most 2000 characters.
    #[serde(default)]
    pub(super) description: Option<String>,
    /// The color of its mark. Without it, that is blue.
    #[serde(default)]
    pub(super) color: Option<GivenColor>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeProject {
    /// The id of the project.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) name: Option<String>,
    /// The whole new description, as plain text.
    #[serde(default)]
    pub(super) description: Option<String>,
    /// The new color of its mark.
    #[serde(default)]
    pub(super) color: Option<GivenColor>,
}

/// The color of a project.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum GivenColor {
    Blue,
    Teal,
    Green,
    Gold,
    Orange,
    Red,
    Pink,
    Purple,
}

impl From<GivenColor> for Colour {
    fn from(color: GivenColor) -> Self {
        match color {
            GivenColor::Blue => Self::Blue,
            GivenColor::Teal => Self::Teal,
            GivenColor::Green => Self::Green,
            GivenColor::Gold => Self::Gold,
            GivenColor::Orange => Self::Orange,
            GivenColor::Red => Self::Red,
            GivenColor::Pink => Self::Pink,
            GivenColor::Purple => Self::Purple,
        }
    }
}

pub(super) async fn create(records: &Records, takes: CreateProject) -> Result<Done, Refusal> {
    let workspace = places::workspace(records, &takes.workspace).await?;
    let details = ProjectDetails {
        name: line("name", &takes.name)?,
        description: text("description", &takes.description.unwrap_or_default())?,
        instructions: Text::default(),
    };
    let id = Id::new();
    let colour = takes.color.map_or(Colour::FIRST, Colour::from);
    let project = records
        .create_project(workspace, id, details, colour, None)
        .await?;
    Ok(saved(&project))
}

pub(super) async fn change(records: &Records, takes: ChangeProject) -> Result<Done, Refusal> {
    let (workspace, id) = places::project(records, "id", &takes.id).await?;
    let project = (records.list_projects(workspace).await?.into_iter())
        .find(|project| project.id == id)
        .ok_or(RecordError::ProjectNotFound)?;
    let mut details = project.details;
    if let Some(name) = &takes.name {
        details.name = line("name", name)?;
    }
    if let Some(description) = &takes.description {
        details.description = text("description", description)?;
    }
    let colour = takes.color.map_or(project.colour, Colour::from);
    let project = records
        .change_project(workspace, id, takes.revision, details, colour)
        .await?;
    Ok(saved(&project))
}

fn saved(project: &Project) -> Done {
    let place = ActivityOfPlace::Project {
        id: project.id,
        title: project.details.name.as_str().to_owned(),
    };
    Done::at(
        describe(project),
        WorkPlace {
            workspace_id: project.workspace_id,
            project_id: Some(project.id),
            place,
        },
    )
}

fn describe(project: &Project) -> Value {
    json!({
        "id": project.id,
        "name": project.details.name,
        "description": project.details.description,
        "color": project.colour,
        "revision": project.revision,
    })
}

/// A workspace by its name. Personal is said to be it, because another one can have the same name.
pub(super) fn describe_workspace(workspace: &Workspace) -> Value {
    let mut says = json!({ "id": workspace.id, "name": workspace.name });
    if workspace.is_personal {
        says["is_personal"] = true.into();
    }
    says
}

pub(super) async fn list(records: &Records) -> Result<Done, Refusal> {
    let access = records.read_ai_access().await?;
    let mut all = Vec::new();
    for workspace in records.list_workspaces().await? {
        let projects = records.list_projects(workspace.id).await?;
        let mut described = Vec::new();
        for project in &projects {
            // By its folder an agent knows which project it works for, whatever is on screen.
            let codebases = records.list_codebases(workspace.id, project.id).await?;
            let folders = codebases.iter().map(|one| json!(one.folder.as_path()));
            let mut says = describe(project);
            says["codebases"] = folders.collect();
            described.push(says);
        }
        let mut says = describe_workspace(&workspace);
        says["projects"] = described.into();
        if !access.is_open(workspace.id, None) {
            says["what_is_in_no_project"] = "closed to AI".into();
        }
        all.push(says);
    }
    let mut says = json!({ "workspaces": all });
    if access.places.iter().any(|place| !place.is_open) {
        says["note"] = KEPT_BACK.into();
    }
    Ok(Done::read(says))
}
