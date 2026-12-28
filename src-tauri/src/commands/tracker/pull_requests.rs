//! The links between tickets and pull requests.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{LinkedTicket, Records, Ticket, TrackerAt};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::code::{CodebaseOfProject, PullRequestOfCodebase};
use crate::commands::error::CommandError;

/// A pull request to link a ticket to.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewPullRequestLink {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    /// Of the link.
    #[ts(type = "string")]
    id: Id,
    codebase: CodebaseOfProject,
    number: u32,
}

/// The link of a ticket to a pull request, by its id.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PullRequestLink {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
}

/// The tickets that are linked to a pull request.
#[tauri::command]
pub async fn list_tickets_of_pull_request(
    records: State<'_, Records>,
    args: Checked<PullRequestOfCodebase>,
) -> Result<Vec<LinkedTicket>, CommandError> {
    let Checked(args) = args;
    let of = args.codebase.review(&records, args.number).await?;
    Ok(records.list_tickets_of_pull_request(of).await?)
}

/// Links a ticket to a pull request of a codebase of its project.
#[tauri::command]
pub async fn link_pull_request(
    records: State<'_, Records>,
    args: Checked<NewPullRequestLink>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    let to = args.codebase.review(&records, args.number).await?;
    Ok(records
        .link_pull_request(args.tracker, args.ticket_id, args.id, to)
        .await?)
}

/// Takes the link of a ticket to a pull request away.
#[tauri::command]
pub async fn unlink_pull_request(
    records: State<'_, Records>,
    args: Checked<PullRequestLink>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .unlink_pull_request(args.tracker, args.ticket_id, args.id)
        .await?)
}
