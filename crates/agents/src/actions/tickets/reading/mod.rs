//! A tracker with its tickets, in parts, and one ticket as a whole.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{
    Board, ColumnMeaning, ItemSummary, RecordError, Records, SprintState, Ticket, TicketKind,
    TicketSummary,
};
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

use super::changing::other;
use super::{column_of, meaning};
use crate::actions::done::{Done, moment};
use crate::actions::places::name_of;
use crate::actions::refusal::Refusal;
use crate::actions::{places, pull_requests, questions, trackers};
use crate::claims::Holders;
use crate::open::OpenNow;

/// The most tickets of an answer, and how long their details get before it stops, in bytes. Claude Code puts an answer of more
/// than 50,000 characters into a file instead of showing it, and the tracker itself comes on top of these. One ticket that is
/// longer comes whole, alone.
const MOST_TICKETS: usize = 150;

const LONGEST_DETAILS: usize = 44_000;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadTracker {
    /// The id of the tracker.
    pub(in crate::actions) id: String,
    /// Whether to list the tickets that are done too.
    #[serde(default)]
    pub(in crate::actions) with_done: Option<bool>,
    /// Whether each ticket comes whole, with its description, criteria, comments, attachments and links.
    #[serde(default)]
    pub(in crate::actions) with_details: Option<bool>,
    /// The ticket to go on after, when an answer before said that there are more: its `next_after`. Give everything else again.
    #[serde(default)]
    pub(in crate::actions) after: Option<String>,
    /// The `as_of` of an answer before. Only the tickets that changed after it are listed, also the ones that are done.
    #[serde(default)]
    pub(in crate::actions) changed_since: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
}

pub(in crate::actions) async fn read_tracker(
    records: &Records,
    claims: &Holders,
    takes: ReadTracker,
) -> Result<Done, Refusal> {
    let at = places::tracker(records, &takes.id).await?;
    let board = records.read_board(at).await?;
    let since = takes.changed_since.as_deref().map(|given| {
        Refusal::of(
            "changed_since",
            OffsetDateTime::parse(given.trim(), &Rfc3339)
                .map_err(|_| "it is the `as_of` of an answer before"),
        )
    });
    let since = since.transpose()?;
    let with_done = takes.with_done.unwrap_or(false) || since.is_some();
    // Whoever goes on names a ticket and not a number, because others finish some meanwhile.
    let begin = match &takes.after {
        Some(name) => {
            let id = other(&board, name)?;
            1 + (board.tickets.iter().position(|ticket| ticket.id == id)).unwrap_or(0)
        }
        None => 0,
    };
    let is_open = |ticket: &&TicketSummary| meaning(&board, ticket) != Some(ColumnMeaning::Done);
    let is_asked = |ticket: &&TicketSummary| {
        (with_done || is_open(ticket)) && since.is_none_or(|since| ticket.updated_at > since)
    };
    let left: Vec<_> = board.tickets[begin..].iter().filter(is_asked).collect();
    let items = match takes.with_details.unwrap_or(false) {
        true => Some(
            records
                .list_items(at.workspace_id, Some(at.project_id))
                .await?,
        ),
        false => None,
    };
    let mut shown = Vec::new();
    let mut length = 0;
    for ticket in left.iter().take(MOST_TICKETS) {
        let says = match &items {
            Some(items) => match records.read_ticket(at, ticket.id).await {
                Ok(ticket) => describe_whole(&board, claims, items, &ticket),
                // Somebody deleted it just now.
                Err(RecordError::TicketNotFound) => continue,
                Err(error) => return Err(error.into()),
            },
            None => describe_summary(&board, claims, ticket),
        };
        length += says.to_string().len();
        if items.is_some() && !shown.is_empty() && length > LONGEST_DETAILS {
            break;
        }
        shown.push((ticket.id, says));
    }

    let mut says = trackers::describe(&board);
    let last = (shown.last()).and_then(|(id, _)| left.iter().position(|ticket| ticket.id == *id));
    let more = left.len() - last.map_or(0, |last| last + 1);
    says["tickets"] = shown.into_iter().map(|(_, says)| says).collect();
    if board.tracker.details.uses_sprints {
        let sprints = (board.sprints.iter())
            .filter(|sprint| with_done || sprint.state != SprintState::Finished);
        says["sprints"] = sprints.map(trackers::sprints::describe).collect();
    }
    if let Some(last) = last.filter(|_| more > 0) {
        says["more_tickets"] = more.into();
        says["next_after"] = name_of(&board.tracker, left[last]).into();
    }
    let hidden = board
        .tickets
        .iter()
        .filter(|ticket| !is_open(ticket))
        .count();
    if hidden > 0 && !with_done {
        says["tickets_done_and_not_listed"] = hidden.into();
    }
    // The moment of the last change that is in this answer: whatever comes later is newer than that.
    let newest = board.tickets.iter().map(|ticket| ticket.updated_at).max();
    if let Some(moment) = newest.max(since).and_then(|at| at.format(&Rfc3339).ok()) {
        says["as_of"] = moment.into();
    }
    let mut done = Done::read(says);
    // The person can have moved one there.
    done.finished = (board.tickets.iter())
        .filter(|ticket| claims.contains_key(&ticket.id) && !is_open(ticket))
        .map(|ticket| ticket.id)
        .collect();
    Ok(done)
}

pub(in crate::actions) async fn read(
    records: &Records,
    open: Option<&OpenNow>,
    claims: &Holders,
    takes: ReadTicket,
) -> Result<Done, Refusal> {
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
    let ticket = records.read_ticket(at, id).await?;
    let board = records.read_board(at).await?;
    let items = match ticket.linked.is_empty() {
        true => Vec::new(),
        false => {
            records
                .list_items(at.workspace_id, Some(at.project_id))
                .await?
        }
    };
    let mut says = describe_whole(&board, claims, &items, &ticket);
    says["project"] = json!(at.project_id);
    says["tracker"] = json!(at.id);
    says["has"] = (board.tickets.iter())
        .filter(|other| other.parent_id == Some(id))
        .map(|other| describe_summary(&board, claims, other))
        .collect();
    let waits_for = questions::of_ticket(records, at.workspace_id, at.project_id, id).await?;
    if !waits_for.is_empty() {
        says["waits_for"] = waits_for.into();
    }
    Ok(Done::read(says))
}

/// A ticket with everything that is written in it.
fn describe_whole(
    board: &Board,
    claims: &Holders,
    items: &[ItemSummary],
    ticket: &Ticket,
) -> Value {
    let mut says = describe_summary(board, claims, &ticket.summary);
    says["id"] = json!(ticket.summary.id);
    says["revision"] = ticket.summary.revision.into();
    says["description"] = json!(ticket.description);
    says["criteria"] = (ticket.criteria.iter())
        .map(|criterion| json!({ "id": criterion.id, "text": criterion.text, "is_done": criterion.is_done }))
        .collect();
    says["comments"] = (ticket.comments.iter())
        .map(|comment| {
            let by = comment
                .author_app
                .as_ref()
                .map_or("the person", |app| app.as_str());
            json!({ "id": comment.id, "revision": comment.revision, "by": by, "at": moment(comment.created_at), "text": comment.text })
        })
        .collect();
    says["attachments"] = (ticket.attachments.iter())
        .map(|attachment| json!(attachment.name))
        .collect();
    if !ticket.linked.is_empty() {
        says["linked"] = (items.iter())
            .filter(|item| ticket.linked.contains(&item.id))
            .map(|item| json!({ "id": item.id, "kind": item.kind, "title": item.title }))
            .collect();
    }
    if !ticket.summary.pull_requests.is_empty() {
        says["pull_requests"] =
            pull_requests::linking::describe_links(&ticket.summary.pull_requests);
    }
    says
}

fn describe_summary(board: &Board, claims: &Holders, ticket: &TicketSummary) -> Value {
    let name = |id: Id| {
        let found = board.tickets.iter().find(|other| other.id == id);
        found.map(|other| name_of(&board.tracker, other))
    };
    let mut says = json!({
        "ticket": name_of(&board.tracker, ticket),
        "kind": ticket.kind,
        "title": ticket.title,
        "column": column_of(&board.tracker, ticket).map(|column| &column.name),
        "priority": ticket.priority,
    });
    // What it does not have would only make a long list longer.
    if let Some(parent) = ticket.parent_id.and_then(name) {
        let field = if ticket.kind == TicketKind::Subtask {
            "part_of"
        } else {
            "epic"
        };
        says[field] = parent.into();
    }
    let sprint = (board.sprints.iter()).find(|sprint| ticket.sprint_id == Some(sprint.id));
    if let Some(sprint) = sprint {
        says["sprint"] = sprint.sprint_number.into();
    }
    if !ticket.labels.as_slice().is_empty() {
        says["labels"] = json!(ticket.labels);
    }
    if let Some(points) = ticket.points {
        says["points"] = json!(points);
    }
    if let Some(due) = ticket.due {
        says["due"] = json!(due);
    }
    if ticket.criteria_count > 0 {
        says["criteria_met"] =
            format!("{} of {}", ticket.criteria_done, ticket.criteria_count).into();
    }
    if ticket.comment_count > 0 {
        says["comment_count"] = ticket.comment_count.into();
    }
    // One that is done is nobody's any more, whoever moved it there.
    if let Some(holder) = claims.get(&ticket.id)
        && meaning(board, ticket) != Some(ColumnMeaning::Done)
    {
        says["taken_by"] = json!(holder);
    }
    says["changed"] = moment(ticket.updated_at).into();
    says
}
