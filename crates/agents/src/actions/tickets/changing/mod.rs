//! A new ticket, and a change of one.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::{Day, Id, Line, Whole};
use strander_core::records::{
    Board, MOST_CRITERIA, Priority, RecordError, Records, TicketKind, TicketProperty, TicketSpot,
    TicketStart, TicketSummary, TicketText,
};

use crate::actions::done::Done;
use crate::actions::given::{line, text};
use crate::actions::places::name_of;
use crate::actions::refusal::Refusal;
use crate::actions::trackers::column;
use crate::actions::{given, places, tickets};
use crate::open::OpenNow;

/// What a ticket is.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum GivenKind {
    Story,
    Task,
    Bug,
    Epic,
    Subtask,
}

impl From<GivenKind> for TicketKind {
    fn from(kind: GivenKind) -> Self {
        match kind {
            GivenKind::Story => Self::Story,
            GivenKind::Task => Self::Task,
            GivenKind::Bug => Self::Bug,
            GivenKind::Epic => Self::Epic,
            GivenKind::Subtask => Self::Subtask,
        }
    }
}

/// How soon a ticket is to be done.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum GivenPriority {
    Urgent,
    High,
    Medium,
    Low,
}

impl From<GivenPriority> for Priority {
    fn from(priority: GivenPriority) -> Self {
        match priority {
            GivenPriority::Urgent => Self::Urgent,
            GivenPriority::High => Self::High,
            GivenPriority::Medium => Self::Medium,
            GivenPriority::Low => Self::Low,
        }
    }
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateTicket {
    /// The id of the tracker.
    pub(in crate::actions) tracker: String,
    /// What it is.
    pub(in crate::actions) kind: GivenKind,
    /// What is to be done, in one line of at most 200 characters.
    pub(in crate::actions) title: String,
    /// The description, as Markdown.
    #[serde(default)]
    pub(in crate::actions) description: Option<String>,
    /// What has to be true before it is done, one line each.
    #[serde(default)]
    pub(in crate::actions) criteria: Option<Vec<String>>,
    /// The ticket that a subtask is a part of, such as PAY-12. Every subtask needs it, and nothing else has it.
    #[serde(default)]
    pub(in crate::actions) part_of: Option<String>,
    /// The epic it belongs to, such as PAY-3.
    #[serde(default)]
    pub(in crate::actions) epic: Option<String>,
    /// The name of the column it starts in. Without it, that is the first one.
    #[serde(default)]
    pub(in crate::actions) column: Option<String>,
    /// The number of the sprint it is planned in. Without it, it is in the backlog.
    #[serde(default)]
    pub(in crate::actions) sprint: Option<u32>,
    /// How soon it is to be done.
    #[serde(default)]
    pub(in crate::actions) priority: Option<GivenPriority>,
    /// Words to find it by.
    #[serde(default)]
    pub(in crate::actions) labels: Option<Vec<String>>,
    /// The effort, from 0 to 100.
    #[serde(default)]
    pub(in crate::actions) points: Option<i32>,
    /// The day it has to be done by, such as 2027-01-11.
    #[serde(default)]
    pub(in crate::actions) due: Option<String>,
}

/// What a ticket can be without.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Clearable {
    Epic,
    Sprint,
    Points,
    Due,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// The revision that you read last. A new title or description needs it.
    #[serde(default)]
    pub(in crate::actions) revision: Option<u32>,
    /// Its new title.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// The whole new description, as Markdown.
    #[serde(default)]
    pub(in crate::actions) description: Option<String>,
    /// What it is from now on. An epic with tickets in it stays one.
    #[serde(default)]
    pub(in crate::actions) kind: Option<GivenKind>,
    /// The name of the column to move it to.
    #[serde(default)]
    pub(in crate::actions) column: Option<String>,
    /// The ticket that it is to stand right before, such as PAY-7.
    #[serde(default)]
    pub(in crate::actions) before: Option<String>,
    /// Whether it goes behind all others in the order, instead of `before`.
    #[serde(default)]
    pub(in crate::actions) to_end: Option<bool>,
    /// The epic it belongs to, such as PAY-3.
    #[serde(default)]
    pub(in crate::actions) epic: Option<String>,
    /// The number of the sprint it is planned in.
    #[serde(default)]
    pub(in crate::actions) sprint: Option<u32>,
    /// How soon it is to be done.
    #[serde(default)]
    pub(in crate::actions) priority: Option<GivenPriority>,
    /// All of its labels, also the ones that stay.
    #[serde(default)]
    pub(in crate::actions) labels: Option<Vec<String>>,
    /// The effort, from 0 to 100.
    #[serde(default)]
    pub(in crate::actions) points: Option<i32>,
    /// The day it has to be done by, such as 2027-01-11.
    #[serde(default)]
    pub(in crate::actions) due: Option<String>,
    /// What to take away from it.
    #[serde(default)]
    pub(in crate::actions) clear: Option<Vec<Clearable>>,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreateTicket,
) -> Result<Done, Refusal> {
    let at = places::tracker(records, &takes.tracker).await?;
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
    let description = text("description", &takes.description.unwrap_or_default())?;
    let criteria = takes.criteria.unwrap_or_default();
    let criteria: Vec<Line<500>> = (criteria.iter())
        .map(|one| line("criteria", one))
        .collect::<Result<_, _>>()?;
    if criteria.len() > MOST_CRITERIA {
        return Err(RecordError::TooManyCriteria.into());
    }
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
    Ok(tickets::saved(at, &board.tracker, &ticket))
}

pub(in crate::actions) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    takes: ChangeTicket,
) -> Result<Done, Refusal> {
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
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

    let text = if takes.title.is_some() || takes.description.is_some() {
        let revision = takes.revision.ok_or_else(|| {
            Refusal::new("A new title or description needs the `revision` that you read last.")
        })?;
        if ticket.summary.revision != revision {
            return Err(RecordError::TicketChanged.into());
        }
        let title = match &takes.title {
            Some(title) => line("title", title)?,
            None => ticket.summary.title.clone(),
        };
        let description = match &takes.description {
            Some(description) => text("description", description)?,
            None => ticket.description.clone(),
        };
        Some((revision, TicketText { title, description }))
    } else {
        None
    };
    if !properties.is_empty() || before.is_some() || to_end {
        let spot = (before.is_some() || to_end).then_some(TicketSpot { before_id: before });
        ticket = records.arrange_ticket(at, id, properties, spot).await?;
    }
    // The text goes last, because the core can still refuse what goes before it, and nothing is to be saved then.
    if let Some((revision, text)) = text {
        ticket = records.change_ticket(at, id, revision, text).await?;
    }
    Ok(tickets::saved(at, &board.tracker, &ticket))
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
            let labels = given::list("labels", labels.collect::<Result<_, _>>()?)?;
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

/// Another ticket of the same tracker, by its name or its id.
pub(super) fn other(board: &Board, name: &str) -> Result<Id, Refusal> {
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
