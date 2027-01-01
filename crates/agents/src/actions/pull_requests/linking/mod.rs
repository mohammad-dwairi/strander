//! The links of tickets to pull requests, for which GitHub is asked nothing.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{LinkedPullRequest, Records, ReviewAt, Ticket};

use crate::actions::done::Done;
use crate::actions::places::{self, find_place};
use crate::actions::refusal::Refusal;
use crate::actions::repositories::{allowed_repository, the_one};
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
    /// Whether they are linked from now on. Without it, they are. `false` takes the link away.
    #[serde(default)]
    pub(in crate::actions) is_linked: Option<bool>,
}

/// Links a ticket to a pull request, or takes such a link away.
pub(in crate::actions) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    takes: PullRequestOfTicket,
) -> Result<Done, Refusal> {
    match takes.is_linked.unwrap_or(true) {
        true => link(records, open, takes).await,
        false => unlink(records, open, takes).await,
    }
}

/// Links a ticket to a pull request of a codebase of its project, in a repository that the person turned this on for.
async fn link(
    records: &Records,
    open: Option<&OpenNow>,
    takes: PullRequestOfTicket,
) -> Result<Done, Refusal> {
    let (at, ticket) = places::ticket(records, open, &takes.ticket).await?;
    // GitHub counts no further, and refuses a whole question with a higher one in it.
    if !(1..=i32::MAX.unsigned_abs()).contains(&takes.number) {
        return Err(Refusal::new("There is no pull request with this number."));
    }
    let named = takes.repository.as_deref();
    let (codebase, repository) =
        allowed_repository(records, at.workspace_id, at.project_id, named).await?;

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
        codebase,
        repository,
        number: takes.number,
    };
    let ticket = records.link_pull_request(at, ticket, Id::new(), to).await?;
    linked(records, &ticket).await
}

/// Takes such a link away, also once the person turned this off or the codebase leads to another repository.
async fn unlink(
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
