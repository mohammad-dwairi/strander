use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use super::{AppName, Attachment, CanvasColour, Column};
use crate::github::GitHubRepository;
use crate::values::{Day, Id, Line, List, Text, Whole};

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

/// A pull request that a ticket is linked to. What it comes to is on GitHub alone.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkedPullRequest {
    /// Of the link.
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub codebase_id: Id,
    /// The one that the codebase led to when it was linked.
    #[ts(type = "string")]
    pub repository: GitHubRepository,
    pub number: u32,
}

/// The effort that a ticket takes, beside that of the others.
pub type Points = Whole<0, 100>;
/// The words that a person gave a ticket.
pub type Labels = List<Line<40>, 20>;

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

/// Something that has to be true before a ticket is done.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Criterion {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub text: Line<500>,
    pub is_done: bool,
}

/// What somebody said about a ticket.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Comment {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    /// Who wrote it: the person who uses this Mac, or an app that they let write here.
    #[ts(type = "string")]
    pub author_id: Id,
    /// The name of that app, or nothing for the person.
    #[ts(type = "string | null")]
    pub author_app: Option<AppName>,
    #[ts(type = "string")]
    pub text: CommentText,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// The text of a comment, which says something.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(try_from = "Text<20_000>")]
pub struct CommentText(Text<20_000>);

impl CommentText {
    pub fn as_str(&self) -> &str {
        self.0.as_str()
    }
}

impl TryFrom<Text<20_000>> for CommentText {
    type Error = &'static str;

    fn try_from(text: Text<20_000>) -> Result<Self, Self::Error> {
        if text.as_str().is_empty() {
            return Err("a comment is blank");
        }
        Ok(Self(text))
    }
}

/// A ticket that is linked to a plan, a document or a canvas, as the page of that one shows it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkedTicket {
    #[ts(type = "string")]
    pub tracker_id: Id,
    #[ts(type = "string")]
    pub tracker_key: super::TrackerKey,
    /// The one that it is in.
    pub column: Column,
    pub ticket: TicketSummary,
}
