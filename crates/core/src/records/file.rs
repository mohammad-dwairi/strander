use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::{
    Colour, MOST_PROJECTS, MOST_WORKSPACES, Project, ProjectDetails, RecordError, Workspace,
};
use crate::local;
use crate::values::{Id, Line};

mod folders;
mod items;
mod reminders;
mod version_1;
mod version_2;

/// The name is from the first version of the file, which held projects alone.
const FILE_NAME: &str = "projects.json";
/// Raise it with every change of the file's shape, so that an older Rover refuses the file instead of losing a part.
const VERSION: u64 = 3;

/// Everything in the file. Every project is in one of the workspaces.
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(from = "Written")]
struct Document {
    version: u64,
    workspaces: Vec<Workspace>,
    projects: Vec<Project>,
}

/// The file in any of the shapes it has had.
#[derive(Deserialize)]
#[serde(untagged)]
enum Written {
    Now(Version3),
    Second(version_2::Document),
    First(version_1::Document),
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Version3 {
    #[serde(rename = "version")]
    _version: u64,
    workspaces: Vec<Workspace>,
    projects: Vec<Project>,
}

impl From<Written> for Document {
    fn from(written: Written) -> Self {
        let (workspaces, projects) = match written {
            Written::Now(now) => (now.workspaces, now.projects),
            Written::Second(second) => second.upgrade(),
            Written::First(first) => first.upgrade(),
        };
        Self {
            version: VERSION,
            workspaces,
            projects,
        }
    }
}

/// The files that hold every record: this one, and one for the items of each project and of each workspace
/// itself. Their reads and writes run one at a time, and each blocks on the disk.
#[derive(Debug)]
pub(super) struct RecordsFile {
    path: PathBuf,
    lock: Mutex<()>,
}

impl RecordsFile {
    pub(super) fn new(data_folder: &Path) -> Self {
        Self {
            path: data_folder.join(FILE_NAME),
            lock: Mutex::new(()),
        }
    }

    pub(super) fn list_workspaces(&self) -> Result<Vec<Workspace>, RecordError> {
        self.with(|document| Ok(std::mem::take(&mut document.workspaces)))
    }

    pub(super) fn create_workspace(
        &self,
        id: Id,
        name: Line<80>,
    ) -> Result<Workspace, RecordError> {
        self.with(|document| {
            if let Some(workspace) = document.workspaces.iter().find(|w| w.id == id) {
                return Ok(workspace.clone());
            }
            if document.workspaces.len() >= MOST_WORKSPACES {
                return Err(RecordError::TooManyWorkspaces);
            }
            let now = OffsetDateTime::now_utc();
            let workspace = Workspace {
                id,
                revision: 1,
                name,
                created_at: now,
                updated_at: now,
            };
            document.workspaces.push(workspace.clone());
            self.write(document)?;
            Ok(workspace)
        })
    }

    pub(super) fn change_workspace(
        &self,
        id: Id,
        revision: u32,
        name: Line<80>,
    ) -> Result<Workspace, RecordError> {
        self.with(|document| {
            let workspace = (document.workspaces.iter_mut())
                .find(|workspace| workspace.id == id)
                .ok_or(RecordError::WorkspaceNotFound)?;
            if workspace.revision != revision {
                return Err(RecordError::WorkspaceChanged);
            }
            workspace.revision += 1;
            workspace.name = name;
            workspace.updated_at = OffsetDateTime::now_utc();
            let changed = workspace.clone();
            self.write(document)?;
            Ok(changed)
        })
    }

    pub(super) fn list_projects(&self, workspace: Id) -> Result<Vec<Project>, RecordError> {
        self.within(workspace, |document| {
            let mut projects = std::mem::take(&mut document.projects);
            projects.retain(|project| project.workspace_id == workspace);
            Ok(projects)
        })
    }

    pub(super) fn create_project(
        &self,
        workspace: Id,
        id: Id,
        details: ProjectDetails,
    ) -> Result<Project, RecordError> {
        self.within(workspace, |document| {
            if let Some(project) = document.projects.iter().find(|p| p.id == id) {
                // The project of another workspace is never told of.
                return if project.workspace_id == workspace {
                    Ok(project.clone())
                } else {
                    Err(RecordError::ProjectNotFound)
                };
            }
            let siblings: Vec<_> = (document.projects.iter())
                .filter(|project| project.workspace_id == workspace)
                .collect();
            if siblings.len() >= MOST_PROJECTS {
                return Err(RecordError::TooManyProjects);
            }
            let now = OffsetDateTime::now_utc();
            let project = Project {
                id,
                workspace_id: workspace,
                revision: 1,
                colour: rarest_colour(&siblings),
                details,
                created_at: now,
                updated_at: now,
            };
            document.projects.push(project.clone());
            self.write(document)?;
            Ok(project)
        })
    }

    pub(super) fn change_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ProjectDetails,
    ) -> Result<Project, RecordError> {
        self.within(workspace, |document| {
            let place = place_of(&document.projects, workspace, id, revision)?;
            let project = &mut document.projects[place];
            project.revision += 1;
            project.details = details;
            project.updated_at = OffsetDateTime::now_utc();
            let changed = project.clone();
            self.write(document)?;
            Ok(changed)
        })
    }

    pub(super) fn delete_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.within(workspace, |document| {
            let place = place_of(&document.projects, workspace, id, revision)?;
            document.projects.remove(place);
            self.write(document)?;
            // The project is gone. What stays of its items can be reached no more.
            if let Err(error) = local::remove(&self.items_path(workspace, Some(id))) {
                log::warn!("The items of a deleted project were not removed: {error}");
            }
            Ok(())
        })
    }

    /// The same as [`Self::with`], for work in a workspace that must exist.
    fn within<T>(
        &self,
        workspace: Id,
        work: impl FnOnce(&mut Document) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.with(|document| {
            if document.workspaces.iter().any(|w| w.id == workspace) {
                work(document)
            } else {
                Err(RecordError::WorkspaceNotFound)
            }
        })
    }

    /// Gives `work` what the file has, while nothing else reads or writes it.
    fn with<T>(
        &self,
        work: impl FnOnce(&mut Document) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        // The lock guards no data, so a panic while it was held leaves nothing inconsistent.
        let _one_at_a_time = self.lock.lock().unwrap_or_else(PoisonError::into_inner);
        let mut document = local::read::<Document>(&self.path, VERSION)?.unwrap_or_default();
        work(&mut document)
    }

    fn write(&self, document: &mut Document) -> Result<(), RecordError> {
        document.version = VERSION;
        Ok(local::write(&self.path, document)?)
    }
}

/// Where the project `id` of `workspace` is, when it is at `revision`.
fn place_of(
    projects: &[Project],
    workspace: Id,
    id: Id,
    revision: u32,
) -> Result<usize, RecordError> {
    let place = projects
        .iter()
        .position(|project| project.id == id && project.workspace_id == workspace)
        .ok_or(RecordError::ProjectNotFound)?;
    if projects[place].revision == revision {
        Ok(place)
    } else {
        Err(RecordError::ProjectChanged)
    }
}

/// The colour that the fewest projects have, the first of them when several do.
fn rarest_colour(projects: &[&Project]) -> Colour {
    let count = |colour| projects.iter().filter(|p| p.colour == colour).count();
    Colour::ALL
        .into_iter()
        .min_by_key(|&colour| count(colour))
        .unwrap_or(Colour::Teal)
}
