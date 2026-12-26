use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;

use super::{Colour, MOST_PROJECTS, Project, ProjectDetails, ProjectError};
use crate::local;
use crate::values::Id;

const FILE_NAME: &str = "projects.json";
/// Raise it with every change of the file's shape, so that an older Rover refuses the file instead of losing a part.
const VERSION: u64 = 1;

/// The file as it is on disk.
#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Document {
    version: u64,
    projects: Vec<Project>,
}

/// The file that holds every project. Its reads and writes run one at a time, and each blocks on the disk.
#[derive(Debug)]
pub(super) struct ProjectsFile {
    path: PathBuf,
    lock: Mutex<()>,
}

impl ProjectsFile {
    pub(super) fn new(data_folder: &Path) -> Self {
        Self {
            path: data_folder.join(FILE_NAME),
            lock: Mutex::new(()),
        }
    }

    pub(super) fn list(&self) -> Result<Vec<Project>, ProjectError> {
        self.with(|projects| Ok(projects.clone()))
    }

    pub(super) fn create(&self, id: Id, details: ProjectDetails) -> Result<Project, ProjectError> {
        self.with(|projects| {
            if let Some(project) = projects.iter().find(|project| project.id == id) {
                return Ok(project.clone());
            }
            if projects.len() >= MOST_PROJECTS {
                return Err(ProjectError::TooMany);
            }
            let now = OffsetDateTime::now_utc();
            let project = Project {
                id,
                revision: 1,
                colour: rarest_colour(projects),
                details,
                created_at: now,
                updated_at: now,
            };
            projects.push(project.clone());
            self.write(projects)?;
            Ok(project)
        })
    }

    pub(super) fn change(
        &self,
        id: Id,
        revision: u32,
        details: ProjectDetails,
    ) -> Result<Project, ProjectError> {
        self.with(|projects| {
            let place = place_of(projects, id, revision)?;
            let project = &mut projects[place];
            project.revision += 1;
            project.details = details;
            project.updated_at = OffsetDateTime::now_utc();
            let changed = project.clone();
            self.write(projects)?;
            Ok(changed)
        })
    }

    pub(super) fn delete(&self, id: Id, revision: u32) -> Result<(), ProjectError> {
        self.with(|projects| {
            let place = place_of(projects, id, revision)?;
            projects.remove(place);
            self.write(projects)
        })
    }

    /// Gives `work` the projects as the file has them, while nothing else reads or writes it.
    fn with<T>(
        &self,
        work: impl FnOnce(&mut Vec<Project>) -> Result<T, ProjectError>,
    ) -> Result<T, ProjectError> {
        // The lock guards no data, so a panic while it was held leaves nothing inconsistent.
        let _one_at_a_time = self.lock.lock().unwrap_or_else(PoisonError::into_inner);
        let mut projects =
            local::read::<Document>(&self.path, VERSION)?.map_or_else(Vec::new, |d| d.projects);
        work(&mut projects)
    }

    fn write(&self, projects: &mut Vec<Project>) -> Result<(), ProjectError> {
        let document = Document {
            version: VERSION,
            projects: std::mem::take(projects),
        };
        Ok(local::write(&self.path, &document)?)
    }
}

/// Where the project `id` is, when it is at `revision`.
fn place_of(projects: &[Project], id: Id, revision: u32) -> Result<usize, ProjectError> {
    let place = projects
        .iter()
        .position(|project| project.id == id)
        .ok_or(ProjectError::NotFound)?;
    if projects[place].revision == revision {
        Ok(place)
    } else {
        Err(ProjectError::Changed)
    }
}

/// The colour that the fewest projects have, the first of them when several do.
fn rarest_colour(projects: &[Project]) -> Colour {
    let count = |colour| projects.iter().filter(|p| p.colour == colour).count();
    Colour::ALL
        .into_iter()
        .min_by_key(|&colour| count(colour))
        .unwrap_or(Colour::Teal)
}
