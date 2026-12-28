use std::collections::HashMap;

use serde_json::{Value, json};
use strander_core::records::{
    ActivityOfPlace, AppName, Board, Column, ColumnMeaning, CommentText, ItemSummary, RecordError,
    Records, SprintState, Ticket, TicketKind, TicketProperty, TicketSpot, TicketStart,
    TicketSummary, TicketText, Tracker, TrackerAt,
};
use strander_core::values::{Day, Id, Line, Whole};

use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

use super::arguments::{
    AddCriterion, ChangeComment, ChangeCriterion, ChangeTicket, Clearable, CommentOnTicket,
    CreateTicket, GivenKind, GivenPriority, ReadTicket, ReadTracker, TickCriterion,
};
use super::reading::moment;
use super::writing::{line, list, text};
use super::{Done, Refusal, WorkPlace, place, pull_requests, trackers};
use crate::access::is_of;
use crate::open::OpenNow;

/// The most tickets of an answer, and how long their details get before it stops, in bytes. Claude Code puts an answer of more
/// than 50,000 characters into a file instead of showing it, and the tracker itself comes on top of these. One ticket that is
/// longer comes whole, alone.
const MOST_TICKETS: usize = 150;
const LONGEST_DETAILS: usize = 44_000;

type Holders = HashMap<Id, AppName>;

pub(super) async fn read_tracker(
    records: &Records,
    claims: &Holders,
    takes: ReadTracker,
) -> Result<Done, Refusal> {
    let at = place::tracker(records, &takes.id).await?;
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
        says["sprints"] = sprints.map(trackers::describe_sprint).collect();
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

/// Whether nobody has to do anything for a ticket any more.
pub(crate) async fn is_done(records: &Records, at: TrackerAt, id: Id) -> Result<bool, Refusal> {
    let board = records.read_board(at).await?;
    let ticket = board.tickets.iter().find(|ticket| ticket.id == id);
    Ok(ticket.is_some_and(|ticket| meaning(&board, ticket) == Some(ColumnMeaning::Done)))
}

pub(super) async fn read(
    records: &Records,
    open: Option<&OpenNow>,
    claims: &Holders,
    takes: ReadTicket,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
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
        says["pull_requests"] = pull_requests::describe_links(&ticket.summary.pull_requests);
    }
    says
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
    Ok(saved(at, &board.tracker, &ticket))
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
    Ok(saved(at, &board.tracker, &ticket))
}

fn first_column(board: &Board, meaning: ColumnMeaning) -> Result<Id, Refusal> {
    let found = (board.tracker.columns.iter()).find(|column| column.meaning == meaning);
    (found.map(|column| column.id))
        .ok_or_else(|| Refusal::new("The tracker has no column that means this."))
}

pub(super) fn meaning(board: &Board, ticket: &TicketSummary) -> Option<ColumnMeaning> {
    column_of(&board.tracker, ticket).map(|column| column.meaning)
}

pub(super) async fn create(records: &Records, takes: CreateTicket) -> Result<Done, Refusal> {
    let at = place::tracker(records, &takes.tracker).await?;
    let board = records.read_board(at).await?;
    let kind = TicketKind::from(takes.kind);
    let part_of = takes
        .part_of
        .as_deref()
        .map(|name| other(&board, name))
        .transpose()?;
    if part_of.is_some() != (kind == TicketKind::Subtask) {
        return Err(Refusal::new(
            "`part_of` is for a subtask, and every subtask needs it.",
        ));
    }
    // All of it is checked before anything is made.
    let title: Line<200> = line("title", &takes.title)?;
    let description = text("description", takes.description.as_deref())?;
    let criteria = takes.criteria.unwrap_or_default();
    let criteria: Vec<Line<500>> = (criteria.iter())
        .map(|one| line("criteria", one))
        .collect::<Result<_, _>>()?;
    let properties = Given {
        kind: None,
        column: takes.column,
        epic: takes.epic,
        sprint: takes.sprint,
        priority: takes.priority,
        labels: takes.labels,
        points: takes.points,
        due: takes.due,
    }
    .check(&board)?;

    let id = Id::new();
    let start = TicketStart {
        kind,
        title: title.clone(),
        part_of,
    };
    let spot = TicketSpot { before_id: None };
    let mut ticket = records
        .create_ticket(at, id, start, properties, spot)
        .await?;
    if !description.as_str().is_empty() {
        let text = TicketText { title, description };
        ticket = records
            .change_ticket(at, id, ticket.summary.revision, text)
            .await?;
    }
    for criterion in criteria {
        ticket = records.add_criterion(at, id, Id::new(), criterion).await?;
    }
    Ok(saved(at, &board.tracker, &ticket))
}

pub(super) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    takes: ChangeTicket,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
    let board = records.read_board(at).await?;
    let mut ticket = records.read_ticket(at, id).await?;

    let clear = takes.clear.unwrap_or_default();
    let mut properties = Given {
        kind: takes.kind,
        column: takes.column,
        epic: takes.epic,
        sprint: takes.sprint,
        priority: takes.priority,
        labels: takes.labels,
        points: takes.points,
        due: takes.due,
    }
    .check(&board)?;
    properties.extend(clear.iter().map(|what| match what {
        Clearable::Epic => TicketProperty::Epic(None),
        Clearable::Sprint => TicketProperty::Sprint(None),
        Clearable::Points => TicketProperty::Points(None),
        Clearable::Due => TicketProperty::Due(None),
    }));
    let before = takes
        .before
        .as_deref()
        .map(|name| other(&board, name))
        .transpose()?;

    let to_end = takes.to_end.unwrap_or(false);
    if to_end && before.is_some() {
        return Err(Refusal::new(
            "Give either `before` or `to_end`, and not both.",
        ));
    }

    if takes.title.is_some() || takes.description.is_some() {
        let revision = takes.revision.ok_or_else(|| {
            Refusal::new("A new title or description needs the `revision` that you read last.")
        })?;
        let title = match &takes.title {
            Some(title) => line("title", title)?,
            None => ticket.summary.title.clone(),
        };
        let description = match &takes.description {
            Some(description) => text("description", Some(description))?,
            None => ticket.description.clone(),
        };
        let text = TicketText { title, description };
        ticket = records.change_ticket(at, id, revision, text).await?;
    }
    if !properties.is_empty() || before.is_some() || to_end {
        let spot = (before.is_some() || to_end).then_some(TicketSpot { before_id: before });
        ticket = records.arrange_ticket(at, id, properties, spot).await?;
    }
    Ok(saved(at, &board.tracker, &ticket))
}

pub(super) async fn comment(
    records: &Records,
    open: Option<&OpenNow>,
    takes: CommentOnTicket,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
    let comment = Refusal::of(
        "text",
        CommentText::try_from(text("text", Some(&takes.text))?),
    )?;
    let ticket = records.add_comment(at, id, Id::new(), comment).await?;
    done(records, at, &ticket).await
}

pub(super) async fn change_comment(
    records: &Records,
    open: Option<&OpenNow>,
    app: &AppName,
    takes: ChangeComment,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
    let comment = place::id("comment", &takes.comment)?;
    let ticket = records.read_ticket(at, id).await?;
    let known = (ticket.comments.iter().find(|one| one.id == comment))
        .ok_or_else(|| Refusal::new("The ticket has no such comment. read_ticket has them."))?;
    // It stays under the name of its author, so nobody else puts words into it.
    if (known.author_app.as_ref()).is_none_or(|author| !is_of(author, app)) {
        return Err(Refusal::new(
            "This comment is not yours. Write one of your own with comment_on_ticket.",
        ));
    }
    let said = text("text", Some(&takes.text))?;
    let said = Refusal::of("text", CommentText::try_from(said))?;
    let change = records.change_comment(at, id, comment, takes.revision, said);
    done(records, at, &change.await?).await
}

pub(super) async fn change_criterion(
    records: &Records,
    open: Option<&OpenNow>,
    takes: ChangeCriterion,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
    let criterion = place::id("criterion", &takes.criterion)?;
    let said = line("text", &takes.text)?;
    let ticket = records.read_ticket(at, id).await?;
    let known = (ticket.criteria.iter().find(|one| one.id == criterion))
        .ok_or_else(|| Refusal::new("The ticket has no such criterion. read_ticket has them."))?;
    // A criterion has no revision, so its words say what the change was made on.
    if known.text.as_str() != takes.was.trim() {
        return Err(Refusal::new(
            "The criterion does not say `was` any more. Read the ticket again, and make your change on what it says now.",
        ));
    }
    let change = records.change_criterion(at, id, criterion, said, known.is_done);
    done(records, at, &change.await?).await
}

pub(super) async fn add_criterion(
    records: &Records,
    open: Option<&OpenNow>,
    takes: AddCriterion,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
    let criterion = line("text", &takes.text)?;
    let ticket = records.add_criterion(at, id, Id::new(), criterion).await?;
    done(records, at, &ticket).await
}

pub(super) async fn tick_criterion(
    records: &Records,
    open: Option<&OpenNow>,
    takes: TickCriterion,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
    let criterion = place::id("criterion", &takes.criterion)?;
    let ticket = records.read_ticket(at, id).await?;
    let text = (ticket.criteria.iter().find(|one| one.id == criterion))
        .map(|one| one.text.clone())
        .ok_or_else(|| Refusal::new("The ticket has no such criterion. read_ticket has them."))?;
    let change = records.change_criterion(at, id, criterion, text, takes.is_done);
    done(records, at, &change.await?).await
}

async fn done(records: &Records, at: TrackerAt, ticket: &Ticket) -> Result<Done, Refusal> {
    let tracker = records.read_board(at).await?.tracker;
    Ok(saved(at, &tracker, ticket))
}

/// What is said of a ticket beside its text, not checked yet.
struct Given {
    kind: Option<GivenKind>,
    column: Option<String>,
    epic: Option<String>,
    sprint: Option<u32>,
    priority: Option<GivenPriority>,
    labels: Option<Vec<String>>,
    points: Option<i32>,
    due: Option<String>,
}

impl Given {
    fn check(self, board: &Board) -> Result<Vec<TicketProperty>, Refusal> {
        let mut all = Vec::new();
        if let Some(kind) = self.kind {
            all.push(TicketProperty::Kind(kind.into()));
        }
        if let Some(name) = &self.column {
            all.push(TicketProperty::Column(column(&board.tracker, name)?));
        }
        if let Some(name) = &self.epic {
            all.push(TicketProperty::Epic(Some(other(board, name)?)));
        }
        if let Some(number) = self.sprint {
            let sprint = board
                .sprints
                .iter()
                .find(|sprint| sprint.sprint_number == number);
            let sprint = sprint.ok_or_else(|| Refusal::new("The tracker has no such sprint."))?;
            all.push(TicketProperty::Sprint(Some(sprint.id)));
        }
        if let Some(priority) = self.priority {
            all.push(TicketProperty::Priority(priority.into()));
        }
        if let Some(labels) = &self.labels {
            let labels = labels.iter().map(|label| line("labels", label));
            let labels = list("labels", labels.collect::<Result<_, _>>()?)?;
            all.push(TicketProperty::Labels(labels));
        }
        if let Some(points) = self.points {
            let points = Refusal::of("points", Whole::new(points))?;
            all.push(TicketProperty::Points(Some(points)));
        }
        if let Some(due) = &self.due {
            let day = Day::parse(due).ok_or("it is no day such as 2027-01-11");
            all.push(TicketProperty::Due(Some(Refusal::of("due", day)?)));
        }
        Ok(all)
    }
}

pub(super) fn column(tracker: &Tracker, name: &str) -> Result<Id, Refusal> {
    let is_named = |column: &&Column| {
        column.name.as_str().to_lowercase() == name.trim().to_lowercase()
            || column.id.to_string() == name
    };
    let found = tracker.columns.iter().find(is_named);
    found.map(|column| column.id).ok_or_else(|| {
        let names: Vec<_> = tracker
            .columns
            .iter()
            .map(|column| column.name.as_str())
            .collect();
        Refusal(format!(
            "The tracker has no such column. It has: {}.",
            names.join(", ")
        ))
    })
}

/// Another ticket of the same tracker, by its name or its id.
fn other(board: &Board, name: &str) -> Result<Id, Refusal> {
    let name = name.trim();
    let is_named = |ticket: &&TicketSummary| {
        name_of(&board.tracker, ticket).eq_ignore_ascii_case(name) || ticket.id.to_string() == name
    };
    let found = board.tickets.iter().find(is_named);
    found.map(|ticket| ticket.id).ok_or_else(|| {
        Refusal(format!(
            "The tracker {} has no ticket {name}.",
            board.tracker.key.as_str()
        ))
    })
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
    let mut done = Done::at(says, place_of(at, tracker, summary));
    done.finished.extend(is_done.then_some(summary.id));
    done
}

pub(super) fn place_of(at: TrackerAt, tracker: &Tracker, ticket: &TicketSummary) -> WorkPlace {
    WorkPlace {
        workspace_id: at.workspace_id,
        project_id: Some(at.project_id),
        place: ActivityOfPlace::Ticket {
            id: ticket.id,
            tracker_id: at.id,
            kind: ticket.kind,
            title: ticket.title.as_str().to_owned(),
            name: name_of(tracker, ticket),
        },
    }
}

pub(super) fn name_of(tracker: &Tracker, ticket: &TicketSummary) -> String {
    format!("{}-{}", tracker.key.as_str(), ticket.ticket_number)
}

fn column_of<'a>(tracker: &'a Tracker, ticket: &TicketSummary) -> Option<&'a Column> {
    tracker
        .columns
        .iter()
        .find(|column| column.id == ticket.column_id)
}
