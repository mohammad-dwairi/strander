//! The tickets of a tracker, with their criteria, their comments and their links to items.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line, List};
use strander_core::records::{
    CommentText, LinkedTicket, Records, Ticket, TicketProperty, TicketSpot, TicketStart,
    TicketText, TrackerAt,
};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// A ticket to read.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneTicket {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
}

/// A ticket to create. The page makes the id and keeps it for another try, so one intent makes one ticket.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewTicket {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    start: TicketStart,
    #[ts(as = "Vec<TicketProperty>")]
    properties: List<TicketProperty, 8>,
    spot: TicketSpot,
}

/// What is written in a ticket from now on, and the revision that it was typed on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TicketChange {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    text: TicketText,
}

/// Choices about a ticket, and where it goes. Null leaves it where it is.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TicketArrangement {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    #[ts(as = "Vec<TicketProperty>")]
    properties: List<TicketProperty, 8>,
    #[serde(deserialize_with = "Option::deserialize")]
    spot: Option<TicketSpot>,
}

/// A ticket to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TicketDeletion {
    tracker: TrackerAt,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// A criterion to add to a ticket. The page makes the id.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewCriterion {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    text: Line<500>,
}

/// What a criterion says from now on, and whether it is met.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CriterionChange {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    text: Line<500>,
    is_done: bool,
}

/// A criterion to delete.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CriterionDeletion {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
}

/// A comment to add to a ticket. The page makes the id.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewComment {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    text: CommentText,
}

/// What a comment says from now on, and the revision that it was typed on.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CommentChange {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
    #[ts(type = "string")]
    text: CommentText,
}

/// A comment to delete, at the revision the person saw.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CommentDeletion {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
    revision: u32,
}

/// Whether a ticket is linked to a plan, a document or a canvas of its project.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TicketLink {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    item_id: Id,
    is_linked: bool,
}

/// The item whose tickets to list.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TicketsOfItem {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    item_id: Id,
}

/// A ticket with all that is in it.
#[tauri::command]
pub async fn read_ticket(
    records: State<'_, Records>,
    args: Checked<OneTicket>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records.read_ticket(args.tracker, args.id).await?)
}

/// Creates a ticket, or gives the one that has the id already.
#[tauri::command]
pub async fn create_ticket(
    records: State<'_, Records>,
    args: Checked<NewTicket>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .create_ticket(
            args.tracker,
            args.id,
            args.start,
            args.properties.into(),
            args.spot,
        )
        .await?)
}

/// Replaces what is written in a ticket.
#[tauri::command]
pub async fn change_ticket(
    records: State<'_, Records>,
    args: Checked<TicketChange>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .change_ticket(args.tracker, args.id, args.revision, args.text)
        .await?)
}

/// Makes choices about a ticket, puts it somewhere else, or both.
#[tauri::command]
pub async fn arrange_ticket(
    records: State<'_, Records>,
    args: Checked<TicketArrangement>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .arrange_ticket(args.tracker, args.id, args.properties.into(), args.spot)
        .await?)
}

/// Deletes a ticket for good, with its subtasks.
#[tauri::command]
pub async fn delete_ticket(
    records: State<'_, Records>,
    args: Checked<TicketDeletion>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_ticket(args.tracker, args.id, args.revision)
        .await?)
}

/// Adds a criterion to a ticket.
#[tauri::command]
pub async fn add_criterion(
    records: State<'_, Records>,
    args: Checked<NewCriterion>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .add_criterion(args.tracker, args.ticket_id, args.id, args.text)
        .await?)
}

/// Replaces a criterion.
#[tauri::command]
pub async fn change_criterion(
    records: State<'_, Records>,
    args: Checked<CriterionChange>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .change_criterion(
            args.tracker,
            args.ticket_id,
            args.id,
            args.text,
            args.is_done,
        )
        .await?)
}

/// Deletes a criterion for good.
#[tauri::command]
pub async fn delete_criterion(
    records: State<'_, Records>,
    args: Checked<CriterionDeletion>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_criterion(args.tracker, args.ticket_id, args.id)
        .await?)
}

/// Adds a comment to a ticket.
#[tauri::command]
pub async fn add_comment(
    records: State<'_, Records>,
    args: Checked<NewComment>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .add_comment(args.tracker, args.ticket_id, args.id, args.text)
        .await?)
}

/// Replaces the text of a comment.
#[tauri::command]
pub async fn change_comment(
    records: State<'_, Records>,
    args: Checked<CommentChange>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .change_comment(
            args.tracker,
            args.ticket_id,
            args.id,
            args.revision,
            args.text,
        )
        .await?)
}

/// Deletes a comment for good.
#[tauri::command]
pub async fn delete_comment(
    records: State<'_, Records>,
    args: Checked<CommentDeletion>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_comment(args.tracker, args.ticket_id, args.id, args.revision)
        .await?)
}

/// Links a ticket to an item, or takes the link away.
#[tauri::command]
pub async fn link_ticket(
    records: State<'_, Records>,
    args: Checked<TicketLink>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .link_ticket(args.tracker, args.ticket_id, args.item_id, args.is_linked)
        .await?)
}

/// Every ticket of a project that is linked to an item.
#[tauri::command]
pub async fn list_linked_tickets(
    records: State<'_, Records>,
    args: Checked<TicketsOfItem>,
) -> Result<Vec<LinkedTicket>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_linked_tickets(args.workspace_id, args.project_id, args.item_id)
        .await?)
}
