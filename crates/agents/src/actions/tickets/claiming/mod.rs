//! What becomes of a ticket when an agent takes it or gives it back.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{
    Board, ColumnMeaning, RecordError, Records, TicketProperty, TrackerAt,
};

use super::meaning;
use crate::actions::done::Done;
use crate::actions::refusal::Refusal;
use crate::actions::tickets;
use crate::actions::trackers::column;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ClaimTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(crate) ticket: String,
    /// Whether to take it although it is under way already and nobody has it, such as when an agent went before it was done. Read
    /// its comments first.
    #[serde(default)]
    pub(crate) resume: Option<bool>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReleaseTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(crate) ticket: String,
    /// The name of the column to leave it in, when it is not to go back to the first one that means to do.
    #[serde(default)]
    pub(crate) column: Option<String>,
}

/// Whether nobody has to do anything for a ticket any more.
pub(crate) async fn is_done(records: &Records, at: TrackerAt, id: Id) -> Result<bool, Refusal> {
    let board = records.read_board(at).await?;
    let ticket = board.tickets.iter().find(|ticket| ticket.id == id);
    Ok(ticket.is_some_and(|ticket| meaning(&board, ticket) == Some(ColumnMeaning::Done)))
}

/// Begins the work on a ticket that the caller has just taken.
pub(crate) async fn claim(
    records: &Records,
    at: TrackerAt,
    id: Id,
    is_resumed: bool,
) -> Result<Done, Refusal> {
    let board = records.read_board(at).await?;
    let ticket =
        (board.tickets.iter().find(|ticket| ticket.id == id)).ok_or(RecordError::TicketNotFound)?;
    let first = first_column(&board, ColumnMeaning::Doing)?;
    let ticket = match meaning(&board, ticket) {
        Some(ColumnMeaning::Done) => {
            return Err(Refusal::new("This ticket is done. Take another one."));
        }
        Some(ColumnMeaning::Doing) if !is_resumed => {
            return Err(Refusal::new(
                "This ticket is under way already, by the person or by an agent that went. Take another one, or ask the person. With `resume` you take it and go on with it.",
            ));
        }
        Some(ColumnMeaning::Doing) => records.read_ticket(at, id).await?,
        _ => {
            let column = vec![TicketProperty::Column(first)];
            records.arrange_ticket(at, id, column, None).await?
        }
    };
    Ok(tickets::saved(at, &board.tracker, &ticket))
}

/// Puts a ticket back for somebody else.
pub(crate) async fn release(
    records: &Records,
    at: TrackerAt,
    id: Id,
    name: Option<&str>,
) -> Result<Done, Refusal> {
    let board = records.read_board(at).await?;
    let to = match name {
        Some(name) => column(&board.tracker, name)?,
        None => first_column(&board, ColumnMeaning::ToDo)?,
    };
    let column = vec![TicketProperty::Column(to)];
    let ticket = records.arrange_ticket(at, id, column, None).await?;
    Ok(tickets::saved(at, &board.tracker, &ticket))
}

fn first_column(board: &Board, meaning: ColumnMeaning) -> Result<Id, Refusal> {
    let found = (board.tracker.columns.iter()).find(|column| column.meaning == meaning);
    (found.map(|column| column.id))
        .ok_or_else(|| Refusal::new("The tracker has no column that means this."))
}
