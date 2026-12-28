//! The file of the workspaces and the projects, in every shape it has had.

use serde::Deserialize;

use super::{version_1, version_2};
use crate::records::places::project::Project;
use crate::records::places::workspace::Workspace;

/// The name is from the first version of the file, which held projects alone.
pub(super) const FILE_NAME: &str = "projects.json";

/// The last one that held records.
pub(super) const VERSION: u64 = 3;

/// Everything in the file. Every project is in one of the workspaces.
#[derive(Default, Deserialize)]
#[serde(from = "Written")]
pub(super) struct Document {
    pub(super) workspaces: Vec<Workspace>,
    pub(super) projects: Vec<Project>,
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
            workspaces,
            projects,
        }
    }
}
