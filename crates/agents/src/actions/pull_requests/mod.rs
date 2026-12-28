//! The pull request that the person has open, and what an app drafts for their review of it. Only the person sends one. The
//! links of tickets to pull requests are here too, for which nothing is asked of GitHub.

pub(super) mod commenting;
pub(super) mod linking;
mod reading;

use serde_json::json;
use strander_core::code::github;
use strander_core::foundation::values::Way;
use strander_core::records::{ActivityOfPlace, Records, ReviewAt};

use super::places::WorkPlace;
use super::refusal::Refusal;
use crate::open::OpenNow;
pub(super) use reading::{ReadPullRequestFile, read, read_file};

/// The review of the pull request on screen, in a repository that the person turned this on for.
async fn opened(records: &Records, open: Option<&OpenNow>) -> Result<ReviewAt, Refusal> {
    let nothing = || {
        Refusal::new(
            "The person has no pull request open in Strander. Ask them to open the one that they mean.",
        )
    };
    let open = open.ok_or_else(nothing)?;
    let (Some(project), Some(pull)) = (open.project_id, &open.pull_request) else {
        return Err(nothing());
    };
    let codebases = records.list_codebases(open.workspace_id, project).await?;
    let codebase = (codebases.iter().find(|one| one.id == pull.codebase_id)).ok_or_else(nothing)?;
    Ok(ReviewAt {
        workspace: open.workspace_id,
        project,
        codebase: codebase.id,
        repository: github::allowed(codebase).await?,
        number: pull.number,
    })
}

fn place_of(at: &ReviewAt) -> WorkPlace {
    WorkPlace {
        workspace_id: at.workspace,
        project_id: Some(at.project),
        place: ActivityOfPlace::PullRequest {
            codebase_id: at.codebase,
            number: at.number,
            title: format!("{} #{}", at.repository, at.number),
        },
    }
}

fn way(path: &str) -> Result<Way, Refusal> {
    serde_json::from_value(json!(path)).map_err(|_| Refusal::new("`path` is no way of a file."))
}
