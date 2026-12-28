//! The links of tickets to pull requests, for which GitHub is asked nothing.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::code::github::{self, GitHubError};
use strander_core::foundation::values::{GitHubRepository, Id};
use strander_core::records::{LinkedPullRequest, Records, ReviewAt, Ticket};

use crate::actions::done::Done;
use crate::actions::places::{self, find_place};
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PullRequestOfTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// The number of the pull request, such as 128.
    #[schemars(range(min = 1, max = 2_147_483_647))]
    pub(in crate::actions) number: u32,
    /// The repository that it is in, such as acme/shop. Needed only when there are several.
    pub(in crate::actions) repository: Option<String>,
}

/// Links a ticket to a pull request of a codebase of its project, in a repository that the person turned this on for.
pub(in crate::actions) async fn link(
    records: &Records,
    open: Option<&OpenNow>,
    takes: PullRequestOfTicket,
) -> Result<Done, Refusal> {
    let (at, ticket) = places::ticket(records, open, &takes.ticket).await?;
    // GitHub counts no further, and refuses a whole question with a higher one in it.
    if !(1..=i32::MAX.unsigned_abs()).contains(&takes.number) {
        return Err(Refusal::new("There is no pull request with this number."));
    }
    let mut allowed = Vec::new();
    for codebase in records
        .list_codebases(at.workspace_id, at.project_id)
        .await?
    {
        match github::allowed(&codebase).await {
            Ok(repository) => allowed.push((codebase.id, repository)),
            Err(GitHubError::NotAllowed) => {}
            Err(error) => return Err(error.into()),
        }
    }
    if allowed.is_empty() {
        return Err(GitHubError::NotAllowed.into());
    }
    let repositories = allowed.iter().map(|(_, repository)| repository);
    let repository = the_one(repositories, takes.repository.as_deref())?;
    let (codebase, _) =
        (allowed.iter().find(|(_, one)| *one == repository)).ok_or(GitHubError::NotAllowed)?;

    let found = records.read_ticket(at, ticket).await?;
    // Two codebases can lead to the same repository, and one link to it says it all.
    let is_linked = (found.summary.pull_requests.iter())
        .any(|link| link.number == takes.number && link.repository == repository);
    if is_linked {
        return linked(records, &found).await;
    }
    let to = ReviewAt {
        workspace: at.workspace_id,
        project: at.project_id,
        codebase: *codebase,
        repository,
        number: takes.number,
    };
    let ticket = records.link_pull_request(at, ticket, Id::new(), to).await?;
    linked(records, &ticket).await
}

/// Takes such a link away, also once the person turned this off or the codebase leads to another repository.
pub(in crate::actions) async fn unlink(
    records: &Records,
    open: Option<&OpenNow>,
    takes: PullRequestOfTicket,
) -> Result<Done, Refusal> {
    let (at, ticket) = places::ticket(records, open, &takes.ticket).await?;
    let mut found = records.read_ticket(at, ticket).await?;
    let links: Vec<LinkedPullRequest> = (found.summary.pull_requests.iter())
        .filter(|link| link.number == takes.number)
        .cloned()
        .collect();
    if links.is_empty() {
        return Err(Refusal::new(
            "The ticket is not linked to a pull request with this number. read_ticket has its links.",
        ));
    }
    let repositories = links.iter().map(|link| &link.repository);
    let repository = the_one(repositories, takes.repository.as_deref())?;
    for link in links.iter().filter(|link| link.repository == repository) {
        found = records.unlink_pull_request(at, ticket, link.id).await?;
    }
    linked(records, &found).await
}

/// The repository that an app named, or the only one there is.
fn the_one<'a>(
    all: impl Iterator<Item = &'a GitHubRepository>,
    named: Option<&str>,
) -> Result<GitHubRepository, Refusal> {
    let mut all: Vec<_> = all.collect();
    // Which codebase comes first decides nothing here.
    all.sort_by_key(ToString::to_string);
    all.dedup();
    let one = match named {
        // GitHub does not tell capitals apart.
        Some(named) => (all.iter()).find(|one| one.to_string().eq_ignore_ascii_case(named.trim())),
        None => all.first().filter(|_| all.len() == 1),
    };
    if let Some(one) = one {
        return Ok((*one).clone());
    }
    let all: Vec<_> = all.iter().map(ToString::to_string).collect();
    Err(Refusal(format!(
        "Name one of these as `repository`: {}. Strander reaches no other here.",
        all.join(", ")
    )))
}

/// What the ticket is linked to after a change of it.
async fn linked(records: &Records, ticket: &Ticket) -> Result<Done, Refusal> {
    let links = describe_links(&ticket.summary.pull_requests);
    let about = find_place(records, None, &ticket.summary.id.to_string()).await?;
    Ok(Done::at(json!({ "pull_requests": links }), about))
}

/// The pull requests that a ticket is linked to, for an app.
pub(in crate::actions) fn describe_links(links: &[LinkedPullRequest]) -> Value {
    (links.iter())
        .map(|link| json!({ "repository": link.repository, "number": link.number }))
        .collect()
}
