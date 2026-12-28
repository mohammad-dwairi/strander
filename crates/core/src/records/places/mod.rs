//! Where everything is: in a workspace, and there in a project or in the workspace itself.

pub(super) mod place;
pub(super) mod project;
pub(super) mod workspace;

pub use project::{Colour, MOST_PROJECTS, Project, ProjectDetails};
pub use workspace::{LastSaved, MOST_WORKSPACES, Workspace};
