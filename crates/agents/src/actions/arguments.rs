//! What each action takes. The words here are what an AI reads.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::records::{Priority, TicketKind};

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct Nothing {}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ListContents {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// How many items to pass over, when an answer before said that there are more.
    #[serde(default)]
    pub(super) skip: Option<usize>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct Search {
    /// The words to look for, as they are written there.
    pub(super) words: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadItem {
    /// The id of a plan, a document, a canvas or a scratch.
    pub(super) id: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadTracker {
    /// The id of the tracker.
    pub(super) id: String,
    /// Whether to list the tickets that are done too.
    #[serde(default)]
    pub(super) with_done: Option<bool>,
    /// How many tickets to pass over, when an answer before said that there are more.
    #[serde(default)]
    pub(super) skip: Option<usize>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
}

/// Something that was decided.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(super) struct GivenDecision {
    /// What was decided, in one line.
    pub(super) title: String,
    /// The reason, as Markdown.
    #[serde(default)]
    pub(super) why: Option<String>,
    /// What was not chosen, as Markdown.
    #[serde(default)]
    pub(super) instead_of: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreatePlan {
    /// The id of the project it goes into.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(super) folder: Option<String>,
    /// Its name, in one line of at most 120 characters.
    pub(super) title: String,
    /// What is to be reached, as Markdown.
    #[serde(default)]
    pub(super) goal: Option<String>,
    /// How, as Markdown.
    #[serde(default)]
    pub(super) approach: Option<String>,
    /// What was decided and why.
    #[serde(default)]
    pub(super) decisions: Option<Vec<GivenDecision>>,
    /// The steps in the order they are taken, each one line without a number.
    #[serde(default)]
    pub(super) steps: Option<Vec<String>>,
    /// What nobody knows yet, as Markdown.
    #[serde(default)]
    pub(super) open_questions: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangePlan {
    /// The id of the plan.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) title: Option<String>,
    /// The whole new goal, as Markdown.
    #[serde(default)]
    pub(super) goal: Option<String>,
    /// The whole new approach, as Markdown.
    #[serde(default)]
    pub(super) approach: Option<String>,
    /// All decisions, also the ones that stay.
    #[serde(default)]
    pub(super) decisions: Option<Vec<GivenDecision>>,
    /// All steps, also the ones that stay, each one line without a number.
    #[serde(default)]
    pub(super) steps: Option<Vec<String>>,
    /// The whole new open questions, as Markdown.
    #[serde(default)]
    pub(super) open_questions: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateDocument {
    /// The id of the project it goes into.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(super) folder: Option<String>,
    /// Its name, in one line of at most 120 characters. Do not repeat it at the top of the text.
    pub(super) title: String,
    /// The text, as Markdown.
    pub(super) text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateScratch {
    /// The id of the workspace in whose personal space it goes.
    pub(super) workspace: String,
    /// The text, as Markdown.
    pub(super) text: String,
    /// Its name, in one line of at most 120 characters. Without it, Strander gives it the next free one, such as scratch3.
    #[serde(default)]
    pub(super) title: Option<String>,
}

/// A part of the text to replace.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(super) struct Replacement {
    /// The words as they are written now. They have to be there exactly once.
    pub(super) find: String,
    /// What stands there instead.
    pub(super) with: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeDocument {
    /// The id of the document or the scratch.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) title: Option<String>,
    /// Parts to replace, one after another.
    #[serde(default)]
    pub(super) replace: Option<Vec<Replacement>>,
    /// The whole new text, as Markdown, instead of `replace`.
    #[serde(default)]
    pub(super) text: Option<String>,
}

/// What a ticket is.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(super) enum GivenKind {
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
pub(super) enum GivenPriority {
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
    pub(super) tracker: String,
    /// What it is.
    pub(super) kind: GivenKind,
    /// What is to be done, in one line of at most 200 characters.
    pub(super) title: String,
    /// The description, as Markdown.
    #[serde(default)]
    pub(super) description: Option<String>,
    /// What has to be true before it is done, one line each.
    #[serde(default)]
    pub(super) criteria: Option<Vec<String>>,
    /// The ticket that a subtask is a part of, such as PAY-12. Every subtask needs it, and nothing else has it.
    #[serde(default)]
    pub(super) part_of: Option<String>,
    /// The epic it belongs to, such as PAY-3.
    #[serde(default)]
    pub(super) epic: Option<String>,
    /// The name of the column it starts in. Without it, that is the first one.
    #[serde(default)]
    pub(super) column: Option<String>,
    /// The number of the sprint it is planned in. Without it, it is in the backlog.
    #[serde(default)]
    pub(super) sprint: Option<u32>,
    /// How soon it is to be done.
    #[serde(default)]
    pub(super) priority: Option<GivenPriority>,
    /// Words to find it by.
    #[serde(default)]
    pub(super) labels: Option<Vec<String>>,
    /// The effort, from 0 to 100.
    #[serde(default)]
    pub(super) points: Option<i32>,
    /// The day it has to be done by, such as 2027-01-11.
    #[serde(default)]
    pub(super) due: Option<String>,
}

/// What a ticket can be without.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(super) enum Clearable {
    Epic,
    Sprint,
    Points,
    Due,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
    /// The revision that you read last. A new title or description needs it.
    #[serde(default)]
    pub(super) revision: Option<u32>,
    /// Its new title.
    #[serde(default)]
    pub(super) title: Option<String>,
    /// The whole new description, as Markdown.
    #[serde(default)]
    pub(super) description: Option<String>,
    /// The name of the column to move it to.
    #[serde(default)]
    pub(super) column: Option<String>,
    /// The ticket that it is to stand right before, such as PAY-7.
    #[serde(default)]
    pub(super) before: Option<String>,
    /// The epic it belongs to, such as PAY-3.
    #[serde(default)]
    pub(super) epic: Option<String>,
    /// The number of the sprint it is planned in.
    #[serde(default)]
    pub(super) sprint: Option<u32>,
    /// How soon it is to be done.
    #[serde(default)]
    pub(super) priority: Option<GivenPriority>,
    /// All of its labels, also the ones that stay.
    #[serde(default)]
    pub(super) labels: Option<Vec<String>>,
    /// The effort, from 0 to 100.
    #[serde(default)]
    pub(super) points: Option<i32>,
    /// The day it has to be done by, such as 2027-01-11.
    #[serde(default)]
    pub(super) due: Option<String>,
    /// What to take away from it.
    #[serde(default)]
    pub(super) clear: Option<Vec<Clearable>>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CommentOnTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
    /// The comment, as Markdown.
    pub(super) text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct AddCriterion {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
    /// What has to be true, in one line.
    pub(super) text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct TickCriterion {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
    /// The id of the criterion, which read_ticket gives.
    pub(super) criterion: String,
    /// Whether it is met.
    pub(super) is_done: bool,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct LinkRecords {
    /// The id of a plan, a document or a canvas, or the name of a ticket, such as PAY-12.
    pub(super) one: String,
    /// The id of a plan, a document or a canvas, or the name of a ticket, such as PAY-12.
    pub(super) other: String,
}

/// How far an app is.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum GivenStatus {
    Working,
    Finished,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReportStatus {
    /// Whether you go on or are done.
    pub(crate) status: GivenStatus,
    /// What you do or did, in one or two plain sentences.
    pub(crate) summary: String,
    /// What it is about: the id of a plan or a document, or the name of a ticket, such as PAY-12.
    #[serde(default)]
    pub(crate) about: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct AskPerson {
    /// The question, in one or two plain sentences that make sense without your conversation.
    pub(crate) question: String,
    /// Up to six answers to choose from, each short. The person can always write another one.
    #[serde(default)]
    pub(crate) choices: Option<Vec<String>>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct WaitForAnswer {
    /// The id of the question, which ask_person gave.
    pub(crate) question: String,
}
