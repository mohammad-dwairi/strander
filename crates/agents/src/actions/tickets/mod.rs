//! What is on a tracker.

mod changing;
mod claiming;
pub(super) mod comments;
pub(super) mod criteria;
mod reading;

use std::collections::HashMap;

use serde_json::json;
use strander_core::foundation::values::Id;
use strander_core::records::{
    AppName, Board, Column, ColumnMeaning, Records, Ticket, TicketSummary, Tracker, TrackerAt,
};

use super::done::Done;
use super::places::{name_of, of_ticket};
use super::refusal::Refusal;
pub(super) use changing::{ChangeTicket, CreateTicket, change, create};
pub(crate) use claiming::{ClaimTicket, ReleaseTicket, claim, is_done, release};
pub(super) use reading::{ReadTicket, ReadTracker, read, read_tracker};

type Holders = HashMap<Id, AppName>;

pub(super) fn meaning(board: &Board, ticket: &TicketSummary) -> Option<ColumnMeaning> {
    column_of(&board.tracker, ticket).map(|column| column.meaning)
}

async fn done(records: &Records, at: TrackerAt, ticket: &Ticket) -> Result<Done, Refusal> {
    let tracker = records.read_board(at).await?.tracker;
    Ok(saved(at, &tracker, ticket))
}

fn saved(at: TrackerAt, tracker: &Tracker, ticket: &Ticket) -> Done {
    let summary = &ticket.summary;
    let says = json!({
        "ticket": name_of(tracker, summary),
        "id": summary.id,
        "title": summary.title,
        "revision": summary.revision,
        "column": column_of(tracker, summary).map(|column| &column.name),
    });
    let is_done =
        column_of(tracker, summary).is_some_and(|column| column.meaning == ColumnMeaning::Done);
    let mut done = Done::at(says, of_ticket(at, tracker, summary));
    done.finished.extend(is_done.then_some(summary.id));
    done
}

fn column_of<'a>(tracker: &'a Tracker, ticket: &TicketSummary) -> Option<&'a Column> {
    tracker
        .columns
        .iter()
        .find(|column| column.id == ticket.column_id)
}
