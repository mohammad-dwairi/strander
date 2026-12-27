use serde_json::{Value, json};
use strander_core::records::{
    ActivityOfPlace, Board, Column, ColumnMeaning, CommentText, Records, SprintState, Ticket,
    TicketKind, TicketProperty, TicketSpot, TicketStart, TicketSummary, TicketText, Tracker,
    TrackerAt,
};
use strander_core::values::{Day, Id, Line, Whole};

use super::arguments::{
    AddCriterion, ChangeTicket, Clearable, CommentOnTicket, CreateTicket, GivenPriority,
    ReadTicket, ReadTracker, TickCriterion,
};
use super::reading::moment;
use super::writing::{line, list, text};
use super::{Done, Refusal, WorkPlace, place};
use crate::open::OpenNow;

/// The most tickets of an answer.
const MOST_TICKETS: usize = 150;

pub(super) async fn read_tracker(records: &Records, takes: ReadTracker) -> Result<Done, Refusal> {
    let at = place::tracker(records, &takes.id).await?;
    let board = records.read_board(at).await?;
    let is_done = |ticket: &TicketSummary| {
        column_of(&board.tracker, ticket)
            .is_some_and(|column| column.meaning == ColumnMeaning::Done)
    };
    let with_done = takes.with_done.unwrap_or(false);
    let tickets: Vec<_> = (board.tickets.iter())
        .filter(|ticket| with_done || !is_done(ticket))
        .collect();
    let skip = takes.skip.unwrap_or(0);
    let shown = tickets.iter().skip(skip).take(MOST_TICKETS);
    let shown: Vec<_> = shown
        .map(|ticket| describe_summary(&board, ticket))
        .collect();

    let tracker = &board.tracker;
    let columns = tracker.columns.iter();
    let columns = columns.map(|column| json!({ "name": column.name, "means": column.meaning }));
    let mut says = json!({
        "id": tracker.id,
        "key": tracker.key,
        "name": tracker.details.name,
        "columns": columns.collect::<Vec<_>>(),
        "tickets": shown,
    });
    if tracker.details.uses_sprints {
        let sprints = (board.sprints.iter())
            .filter(|sprint| with_done || sprint.state != SprintState::Finished)
            .map(|sprint| json!({ "sprint": sprint.sprint_number, "state": sprint.state, "details": sprint.details }));
        says["sprints"] = sprints.collect();
    }
    let left = tickets.len().saturating_sub(skip + MOST_TICKETS);
    if left > 0 {
        says["more_tickets"] = left.into();
    }
    let hidden = board.tickets.len() - tickets.len();
    if hidden > 0 {
        says["tickets_done_and_not_listed"] = hidden.into();
    }
    Ok(Done::read(says))
}

pub(super) async fn read(
    records: &Records,
    open: Option<&OpenNow>,
    takes: ReadTicket,
) -> Result<Done, Refusal> {
    let (at, id) = place::ticket(records, open, &takes.ticket).await?;
    let ticket = records.read_ticket(at, id).await?;
    let board = records.read_board(at).await?;

    let mut says = describe_summary(&board, &ticket.summary);
    says["id"] = json!(id);
    says["revision"] = ticket.summary.revision.into();
    says["project"] = json!(at.project_id);
    says["tracker"] = json!(at.id);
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
            json!({ "by": by, "at": moment(comment.created_at), "text": comment.text })
        })
        .collect();
    let attachments = ticket.attachments.iter();
    says["attachments"] = attachments
        .map(|attachment| json!(attachment.name))
        .collect();
    says["has"] = (board.tickets.iter())
        .filter(|other| other.parent_id == Some(id))
        .map(|other| describe_summary(&board, other))
        .collect();
    if !ticket.linked.is_empty() {
        let items = records
            .list_items(at.workspace_id, Some(at.project_id))
            .await?;
        says["linked"] = (items.iter())
            .filter(|item| ticket.linked.contains(&item.id))
            .map(|item| json!({ "id": item.id, "kind": item.kind, "title": item.title }))
            .collect();
    }
    Ok(Done::read(says))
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
    if !properties.is_empty() || before.is_some() {
        let spot = before.map(|before| TicketSpot {
            before_id: Some(before),
        });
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

fn column(tracker: &Tracker, name: &str) -> Result<Id, Refusal> {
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

fn describe_summary(board: &Board, ticket: &TicketSummary) -> Value {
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
    Done::at(says, place_of(at, tracker, summary))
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

fn name_of(tracker: &Tracker, ticket: &TicketSummary) -> String {
    format!("{}-{}", tracker.key.as_str(), ticket.ticket_number)
}

fn column_of<'a>(tracker: &'a Tracker, ticket: &TicketSummary) -> Option<&'a Column> {
    tracker
        .columns
        .iter()
        .find(|column| column.id == ticket.column_id)
}
