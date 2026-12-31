//! The codebases of a project, their Git and their pull requests, and its linked folders.

pub(super) mod codebase;
pub(super) mod git;
pub(super) mod github;
pub(super) mod linked_folder;

pub(super) use codebase::CodebaseOfProject;
pub(super) use github::PullRequestOfCodebase;
