//! The tickets of each tracker, in the order of the person. What is in one has a folder each.

mod attachment;
pub(in crate::records) mod comment;
pub(in crate::records) mod criterion;
pub(in crate::records) mod link;
mod operations;
mod places;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Day, Id, Line, List, Text, Whole};
use crate::records::content::item::CanvasColour;
pub use attachment::{Attachment, MOST_ATTACHMENTS, MOST_BYTES};
pub(in crate::records) use attachment::{remove_deleted, tidy};
pub use comment::{Comment, MOST_COMMENTS};
pub use criterion::{Criterion, MOST_CRITERIA};
pub use link::{LinkedPullRequest, LinkedTicket};
pub(super) use store::{count_open, of_tracker, put_into_sprint};
pub(in crate::records) use store::{
    delete, find, forget, ids_of, next_of, of_sprint, parts_of, put, remove_all_of, said_of, save,
    set, touch, tracker_of,
};

/// The most tickets a tracker has, with its epics and subtasks, so that its board stays quick to read and to draw.
pub const MOST_TICKETS: usize = 5000;

/// The effort that a ticket takes, beside that of the others.
pub type Points = Whole<0, 100>;

/// The words that a person gave a ticket.
pub type Labels = List<Line<40>, 20>;

/// Something to do in a tracker. The page calls it an item, and the code a ticket, because an item is a plan or a document
/// here.
///
/// Its title and its description are written like a text, so a change of these names the revision that it was made on. All
/// else is one choice among a few, a line of its own, or a place: there the last change wins, and no revision changes.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Ticket {
    pub summary: TicketSummary,
    #[ts(type = "string")]
    pub description: Text<100_000>,
    /// What has to be true before it is done.
    pub criteria: Vec<Criterion>,
    /// The oldest first.
    pub comments: Vec<Comment>,
    /// The oldest first.
    pub attachments: Vec<Attachment>,
    /// The plans, documents and canvases of the project that it is linked to.
    #[ts(type = "string[]")]
    pub linked: Vec<Id>,
}

/// A ticket as a list has it, without what is written in it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TicketSummary {
    #[ts(type = "string")]
    pub id: Id,
    /// The number in its name, as in `PAY-12`. It is never given to another ticket, also not once this one is deleted.
    #[serde(rename = "number")]
    pub ticket_number: u32,
    /// Counts the changes of its title and its description, from 1.
    pub revision: u32,
    pub kind: TicketKind,
    #[ts(type = "string")]
    pub title: Line<200>,
    /// The ticket that a subtask is a part of, and the epic of any other.
    #[ts(type = "string | null")]
    pub parent_id: Option<Id>,
    #[ts(type = "string")]
    pub column_id: Id,
    /// The sprint that it is planned in. A subtask is where its ticket is, and an epic goes over many, so they have none.
    #[ts(type = "string | null")]
    pub sprint_id: Option<Id>,
    pub priority: Priority,
    #[ts(type = "string[]")]
    pub labels: Labels,
    #[ts(type = "number | null")]
    pub points: Option<Points>,
    #[ts(type = "string | null")]
    pub due: Option<Day>,
    /// Of an epic alone, to tell it from the others.
    pub colour: Option<CanvasColour>,
    /// Orders the tickets of a tracker, as text, the lowest first. Those with the same one stand as they were made.
    pub place: String,
    pub criteria_done: u32,
    pub criteria_count: u32,
    pub comment_count: u32,
    pub link_count: u32,
    /// Those that the person linked it to, the first one first.
    pub pull_requests: Vec<LinkedPullRequest>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum TicketKind {
    Story,
    Task,
    Bug,
    /// Holds others together, for more than one sprint. It is in no epic itself.
    Epic,
    /// A part of a story, a task or a bug.
    Subtask,
}

impl TicketKind {
    /// Whether it is work that stands by itself, on the board and in the backlog. Only these three change into each other.
    pub fn is_work(self) -> bool {
        matches!(self, Self::Story | Self::Task | Self::Bug)
    }
}

/// How soon a ticket is to be done, the soonest first.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum Priority {
    Urgent,
    High,
    Medium,
    Low,
}

/// What a person says to create a ticket.
#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TicketStart {
    pub kind: TicketKind,
    #[ts(type = "string")]
    pub title: Line<200>,
    /// The ticket that a subtask is a part of. Every subtask names one, and nothing else does.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub part_of: Option<Id>,
}

/// What is written in a ticket.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct TicketText {
    #[ts(type = "string")]
    pub title: Line<200>,
    #[ts(type = "string")]
    pub description: Text<100_000>,
}

/// One of the choices about a ticket.
#[derive(Debug, Clone, PartialEq, Deserialize, TS)]
#[serde(
    tag = "name",
    content = "value",
    rename_all = "lowercase",
    deny_unknown_fields
)]
#[ts(export)]
pub enum TicketProperty {
    Kind(TicketKind),
    Column(#[ts(type = "string")] Id),
    Epic(#[ts(type = "string | null")] Option<Id>),
    Sprint(#[ts(type = "string | null")] Option<Id>),
    Priority(Priority),
    Labels(#[ts(type = "string[]")] Labels),
    Points(#[ts(type = "number | null")] Option<Points>),
    Due(#[ts(type = "string | null")] Option<Day>),
}

/// Where a ticket goes: right before another one, or behind all without one.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TicketSpot {
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub before_id: Option<Id>,
}
