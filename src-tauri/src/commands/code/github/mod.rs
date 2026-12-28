//! The pull requests of the codebases of a project. The page names a codebase by its id, a pull request by its number and a
//! file by its way, and never a repository to ask about that its Git does not name.

pub(in crate::commands) mod pull_requests;
pub(in crate::commands) mod reviews;

use std::io;

use serde::Deserialize;
use strander_core::code::github::{self, GitHubError, GitHubPlace};
use strander_core::foundation::values::GitHubRepository;
use strander_core::records::{Codebase, Records, ReviewAt};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::code::CodebaseOfProject;
use crate::commands::error::CommandError;
use crate::system::open::Browser;

/// The repository whose pull requests Strander may read for a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PullRequestAccess {
    codebase: CodebaseOfProject,
    /// As the person was shown it, such as `acme/shop`, or null for none any more.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    repository: Option<GitHubRepository>,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PullRequestOfCodebase {
    pub(in crate::commands) codebase: CodebaseOfProject,
    pub(in crate::commands) number: u32,
}

/// The page of GitHub to open: that of a pull request, or with all of them.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PageOfGitHub {
    codebase: CodebaseOfProject,
    #[serde(deserialize_with = "Option::deserialize")]
    number: Option<u32>,
}

impl CodebaseOfProject {
    /// The repository that the person turned this on for.
    async fn on_github(&self, records: &Records) -> Result<GitHubRepository, CommandError> {
        Ok(github::allowed(&self.find(records).await?).await?)
    }

    /// Where the review of a pull request is kept.
    pub(in crate::commands) async fn review(
        &self,
        records: &Records,
        number: u32,
    ) -> Result<ReviewAt, CommandError> {
        Ok(ReviewAt {
            workspace: self.workspace_id,
            project: self.project_id,
            codebase: self.id,
            repository: self.on_github(records).await?,
            number,
        })
    }
}

/// Where the pull requests of a codebase are, as its Git says it. Nothing is asked over the network.
#[tauri::command]
pub async fn find_pull_requests(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<Option<GitHubPlace>, CommandError> {
    let Checked(args) = args;
    Ok(github::place_of(&args.find(&records).await?).await?)
}

/// Lets Strander read the pull requests of the repository of a codebase, or not any more.
#[tauri::command]
pub async fn allow_pull_requests(
    records: State<'_, Records>,
    args: Checked<PullRequestAccess>,
) -> Result<Codebase, CommandError> {
    let Checked(PullRequestAccess {
        codebase,
        repository,
    }) = args;
    if repository.is_some() {
        // The one that they were shown, and no other.
        let place = github::place_of(&codebase.find(&records).await?).await?;
        if place.and_then(|place| place.repository) != repository {
            return Err(GitHubError::NotAllowed.into());
        }
    }
    let (workspace, project) = (codebase.workspace_id, codebase.project_id);
    Ok(records
        .allow_pull_requests(workspace, project, codebase.id, repository)
        .await?)
}

/// Opens a page of GitHub in the person's browser.
#[tauri::command]
pub async fn open_on_github(
    records: State<'_, Records>,
    browser: State<'_, Browser>,
    args: Checked<PageOfGitHub>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let repository = args.codebase.on_github(&records).await?;
    opened(browser.show(&repository, args.number))
}

/// Opens the page where GitHub gives `gh` in the person's browser.
#[tauri::command]
pub async fn open_gh_page(
    browser: State<'_, Browser>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    opened(browser.show_gh())
}

fn opened(is_open: io::Result<bool>) -> Result<(), CommandError> {
    match is_open {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::user(
            "github.no-browser",
            "No app opened the page.",
        )),
        Err(error) => Err(CommandError::internal(error)),
    }
}
