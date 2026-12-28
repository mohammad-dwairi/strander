//! The codebases of a project, their Git and their pull requests.

pub(super) mod codebase;
pub(super) mod git;
pub(super) mod github;

pub(super) use codebase::CodebaseOfProject;
pub(super) use github::PullRequestOfCodebase;
