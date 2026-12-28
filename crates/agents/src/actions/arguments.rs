//! What each action takes. The words here are what an AI reads.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_board::{BoardBackground, LineChange, NewLine, NewPart, PartChange};
use strander_core::records::{Colour, PinPage, Priority, Screens, TicketKind};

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
pub(crate) struct ReadItems {
    /// The ids of plans, documents, canvases and scratches, 100 at most.
    pub(super) ids: Vec<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadTracker {
    /// The id of the tracker.
    pub(super) id: String,
    /// Whether to list the tickets that are done too.
    #[serde(default)]
    pub(super) with_done: Option<bool>,
    /// Whether each ticket comes whole, with its description, criteria, comments, attachments and links.
    #[serde(default)]
    pub(super) with_details: Option<bool>,
    /// The ticket to go on after, when an answer before said that there are more: its `next_after`. Give everything else again.
    #[serde(default)]
    pub(super) after: Option<String>,
    /// The `as_of` of an answer before. Only the tickets that changed after it are listed, also the ones that are done.
    #[serde(default)]
    pub(super) changed_since: Option<String>,
}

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

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateCanvas {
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
    /// A diagram in Mermaid that it begins with.
    #[serde(default)]
    pub(super) diagram: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct DrawDiagram {
    /// The id of the canvas.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// The diagram in Mermaid.
    pub(super) diagram: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeCanvas {
    /// The id of the canvas.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) title: Option<String>,
    /// New cards, pages, items, groups and shapes.
    #[serde(default)]
    pub(super) add_parts: Option<Vec<NewPart>>,
    /// New lines, between new parts and parts that are there.
    #[serde(default)]
    pub(super) add_lines: Option<Vec<NewLine>>,
    /// Parts that say something else from now on.
    #[serde(default)]
    pub(super) change_parts: Option<Vec<PartChange>>,
    /// Lines that say something else from now on.
    #[serde(default)]
    pub(super) change_lines: Option<Vec<LineChange>>,
    /// The ids of parts and lines to take away. A line goes with its part, and what is in a group stays.
    #[serde(default)]
    pub(super) take_away: Option<Vec<String>>,
    /// Whether to give everything on the canvas a new place at the end. It moves what the person put somewhere, so only say so
    /// for a canvas that you made, or when they ask for it.
    #[serde(default)]
    pub(super) tidy: Option<bool>,
    /// Whether the board has dots behind everything, or nothing.
    #[serde(default)]
    pub(super) background: Option<BoardBackground>,
}

/// Where a new screen starts when a document is presented. One also starts at each line `<!-- pagebreak -->` in its text.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub(super) enum GivenScreens {
    LargeHeadings,
    AllHeadings,
    BreaksOnly,
}

impl From<GivenScreens> for Screens {
    fn from(screens: GivenScreens) -> Self {
        match screens {
            GivenScreens::LargeHeadings => Self::Headings,
            GivenScreens::AllHeadings => Self::AllHeadings,
            GivenScreens::BreaksOnly => Self::Breaks,
        }
    }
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
    /// Where a new screen starts when it is presented. Without it, that is at the large headings.
    #[serde(default)]
    pub(super) screens: Option<GivenScreens>,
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
    /// Of a document alone: where a new screen starts when it is presented.
    #[serde(default)]
    pub(super) screens: Option<GivenScreens>,
    /// The whole new text, as Markdown, instead of `replace`.
    #[serde(default)]
    pub(super) text: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreatePage {
    /// The id of the project it goes into.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(super) folder: Option<String>,
    /// Its name, in one line of at most 120 characters. It stands in a tab and not on the page.
    pub(super) title: String,
    /// All of it as HTML, with its styles in a `<style>`. What stands in the body is enough.
    pub(super) html: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangePage {
    /// The id of the page.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) title: Option<String>,
    /// Parts of the HTML to replace, one after another.
    #[serde(default)]
    pub(super) replace: Option<Vec<Replacement>>,
    /// The whole new HTML, instead of `replace`.
    #[serde(default)]
    pub(super) html: Option<String>,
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
pub(crate) struct CreateTracker {
    /// The id of the project it goes into.
    pub(super) project: String,
    /// Its name, in one line of at most 80 characters, such as Payments.
    pub(super) name: String,
    /// What the names of its tickets begin with, as PAY in PAY-12: two to six capital letters and digits, and no other tracker of
    /// the workspace has it. It never changes.
    pub(super) key: String,
    /// Whether the work is planned in sprints, with a backlog. Without them everything is on the board. Ask the person when it is
    /// not clear.
    pub(super) uses_sprints: bool,
}

/// A new name of a column.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(super) struct GivenColumn {
    /// What the column is called now.
    pub(super) column: String,
    /// What it is called from now on, in at most 40 characters.
    pub(super) name: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeTracker {
    /// The id of the tracker.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) name: Option<String>,
    /// Whether the work is planned in sprints from now on.
    #[serde(default)]
    pub(super) uses_sprints: Option<bool>,
    /// The columns that get another name. What each one means stays.
    #[serde(default)]
    pub(super) rename_columns: Option<Vec<GivenColumn>>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PlanSprint {
    /// The id of the tracker.
    pub(super) tracker: String,
    /// What is true once it is over, in at most 300 characters.
    #[serde(default)]
    pub(super) goal: Option<String>,
    /// Its first day, such as 2027-01-11.
    #[serde(default)]
    pub(super) first_day: Option<String>,
    /// Its last day, such as 2027-01-24.
    #[serde(default)]
    pub(super) last_day: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeSprint {
    /// The id of the tracker.
    pub(super) tracker: String,
    /// The number of the sprint.
    pub(super) sprint: u32,
    /// The revision of the sprint that you read last.
    pub(super) revision: u32,
    /// What is true once it is over, in at most 300 characters.
    #[serde(default)]
    pub(super) goal: Option<String>,
    /// Its first day, such as 2027-01-11.
    #[serde(default)]
    pub(super) first_day: Option<String>,
    /// Its last day, such as 2027-01-24.
    #[serde(default)]
    pub(super) last_day: Option<String>,
    /// Whether to start it.
    #[serde(default)]
    pub(super) start: Option<bool>,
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
    /// What it is from now on. An epic with tickets in it stays one.
    #[serde(default)]
    pub(super) kind: Option<GivenKind>,
    /// The name of the column to move it to.
    #[serde(default)]
    pub(super) column: Option<String>,
    /// The ticket that it is to stand right before, such as PAY-7.
    #[serde(default)]
    pub(super) before: Option<String>,
    /// Whether it goes behind all others in the order, instead of `before`.
    #[serde(default)]
    pub(super) to_end: Option<bool>,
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
pub(crate) struct PullRequestOfTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
    /// The number of the pull request, such as 128.
    #[schemars(range(min = 1, max = 2_147_483_647))]
    pub(super) number: u32,
    /// The repository that it is in, such as acme/shop. Needed only when there are several.
    pub(super) repository: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct LinkRecords {
    /// The id of a plan, a document or a canvas, or the name of a ticket, such as PAY-12.
    pub(super) one: String,
    /// The id of a plan, a document or a canvas, or the name of a ticket, such as PAY-12.
    pub(super) other: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateProject {
    /// The id of the workspace it goes into.
    pub(super) workspace: String,
    /// Its name, in one line of at most 80 characters.
    pub(super) name: String,
    /// What it is about, as plain text of at most 2000 characters.
    #[serde(default)]
    pub(super) description: Option<String>,
    /// The color of its mark. Without it, that is blue.
    #[serde(default)]
    pub(super) color: Option<GivenColor>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeProject {
    /// The id of the project.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) name: Option<String>,
    /// The whole new description, as plain text.
    #[serde(default)]
    pub(super) description: Option<String>,
    /// The new color of its mark.
    #[serde(default)]
    pub(super) color: Option<GivenColor>,
}

/// The color of a project.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(super) enum GivenColor {
    Blue,
    Teal,
    Green,
    Gold,
    Orange,
    Red,
    Pink,
    Purple,
}

impl From<GivenColor> for Colour {
    fn from(color: GivenColor) -> Self {
        match color {
            GivenColor::Blue => Self::Blue,
            GivenColor::Teal => Self::Teal,
            GivenColor::Green => Self::Green,
            GivenColor::Gold => Self::Gold,
            GivenColor::Orange => Self::Orange,
            GivenColor::Red => Self::Red,
            GivenColor::Pink => Self::Pink,
            GivenColor::Purple => Self::Purple,
        }
    }
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateFolder {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the folder that it goes into. Without it, it is at the top level.
    #[serde(default)]
    pub(super) in_folder: Option<String>,
    /// Its name, in one line of at most 80 characters, which no other folder beside it has.
    pub(super) name: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct RenameFolder {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the folder.
    pub(super) folder: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    pub(super) name: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct SortFolder {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the folder. Without it, the top level is sorted.
    #[serde(default)]
    pub(super) folder: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct Move {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for the personal space of the person there.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the item or the folder to move, which is there already.
    pub(super) id: String,
    /// The id of the folder that it goes into. Without it, it goes to the top level.
    #[serde(default)]
    pub(super) into_folder: Option<String>,
    /// The id of the item or the folder there that it goes right before. Without it, it goes to the end.
    #[serde(default)]
    pub(super) before: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateReminder {
    /// The id of the workspace in whose personal space it goes.
    pub(super) workspace: String,
    /// What to remember, in one line of at most 300 characters.
    pub(super) text: String,
    /// The day it is for, such as 2027-01-11.
    pub(super) day: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeReminder {
    /// The id of the workspace that it is in.
    pub(super) workspace: String,
    /// The id of the reminder.
    pub(super) reminder: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new text.
    #[serde(default)]
    pub(super) text: Option<String>,
    /// The new day it is for, such as 2027-01-11.
    #[serde(default)]
    pub(super) day: Option<String>,
    /// Whether it is done.
    #[serde(default)]
    pub(super) is_done: Option<bool>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PinRecord {
    /// The id of a plan, a document, a canvas, a scratch or a tracker.
    pub(super) id: String,
    /// `home` for Home, which shows what is pinned of the whole workspace, or `project` for the home page of its own project.
    pub(super) page: GivenPage,
}

/// A home page that something is pinned to.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(super) enum GivenPage {
    Home,
    Project,
}

impl From<GivenPage> for PinPage {
    fn from(page: GivenPage) -> Self {
        match page {
            GivenPage::Home => Self::Home,
            GivenPage::Project => Self::Project,
        }
    }
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PostAnnouncement {
    /// The id of the project whose home page it is on.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for its Home.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// What it is about, in one line of at most 120 characters.
    pub(super) title: String,
    /// What else there is to know, as plain text of at most 1000 characters. One or two sentences are read best.
    #[serde(default)]
    pub(super) text: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeAnnouncement {
    /// The id of the project whose home page it is on.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for its Home.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the announcement.
    pub(super) announcement: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new title.
    #[serde(default)]
    pub(super) title: Option<String>,
    /// Its new text.
    #[serde(default)]
    pub(super) text: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ListChanges {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for all that is in it, the projects too.
    #[serde(default)]
    pub(super) workspace: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct OneChange {
    /// The number of the change, which list_changes gives.
    pub(super) change: u32,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct FinishSprint {
    /// The id of the tracker.
    pub(super) tracker: String,
    /// The number of the sprint.
    pub(super) sprint: u32,
    /// The number of the planned sprint that takes what is not done. Without it, that goes to the backlog.
    #[serde(default)]
    pub(super) unfinished_into: Option<u32>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeComment {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
    /// The id of the comment, which read_ticket gives.
    pub(super) comment: String,
    /// The revision of the comment that you read last.
    pub(super) revision: u32,
    /// The whole new comment, as Markdown.
    pub(super) text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeCriterion {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(super) ticket: String,
    /// The id of the criterion, which read_ticket gives.
    pub(super) criterion: String,
    /// What it says now, as you read it.
    pub(super) was: String,
    /// What it says from now on, in one line.
    pub(super) text: String,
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

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadPullRequestFile {
    /// The way of the file, as read_pull_request lists it.
    pub(super) path: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CommentOnPullRequest {
    /// The `head` of read_pull_request, so that the lines are those that you read.
    pub(super) head: String,
    /// The comments, at most 20 at once.
    pub(super) comments: Vec<LineComment>,
}

/// A comment on a line, or on some lines that follow each other.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct LineComment {
    /// The way of the file.
    pub(super) path: String,
    /// The number of the line, and of the last one when it is about several. It has to be in what read_pull_request_file gave.
    pub(super) line: u32,
    /// The number of the first line, when it is about several.
    #[serde(default)]
    pub(super) first_line: Option<u32>,
    /// Whether the numbers are those before the change, for a line that was taken out. Leave it out for those after it.
    #[serde(default)]
    pub(super) is_before: Option<bool>,
    /// The comment, as Markdown.
    pub(super) text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeReviewComment {
    /// The id of the comment, which read_pull_request gives.
    pub(super) comment: String,
    /// The revision of the comment that you read last.
    pub(super) revision: u32,
    /// The whole new comment, as Markdown.
    pub(super) text: String,
}
