//! What was done, read out of the record of changes for the person: who did it, to what, and which parts of it.

mod operations;
mod store;
mod words;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::Id;
use crate::records::content::item::{ItemDetails, ItemKind};
use crate::records::database::changes::AppName;
use crate::records::home::pin::PinPage;
use crate::records::tracker::ticket::{TicketKind, TicketText};

/// Something that was done in a workspace, by the person or by an app that they let use Strander.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Activity {
    /// The change, by which it is read and undone.
    pub id: u32,
    /// The app that did it, or nothing for the person.
    #[ts(type = "string | null")]
    pub app: Option<AppName>,
    /// The project it was done in, or nothing for the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    /// Where it was done, as it is now.
    pub place: ActivityOfPlace,
    pub did: Did,
    /// The change that took this one back, which can be undone in turn.
    pub undone_by: Option<u32>,
    /// Whether it created something that somebody else built on since, which undoing it would delete too. So it stays.
    pub is_kept: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
}

/// What something was done to, as it is called now.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(tag = "in", rename_all = "lowercase", rename_all_fields = "camelCase")]
#[ts(export)]
pub enum ActivityOfPlace {
    Item {
        #[ts(type = "string")]
        id: Id,
        kind: ItemKind,
        title: String,
    },
    Ticket {
        #[ts(type = "string")]
        id: Id,
        #[ts(type = "string")]
        tracker_id: Id,
        kind: TicketKind,
        title: String,
        /// Its name, as in `PAY-12`.
        name: String,
    },
    /// The tracker itself, with its columns and its sprints.
    Tracker {
        #[ts(type = "string")]
        id: Id,
        title: String,
    },
    Project {
        #[ts(type = "string")]
        id: Id,
        title: String,
    },
    Folder {
        #[ts(type = "string")]
        id: Id,
        title: String,
    },
    /// The person's review of a pull request, until they send it.
    #[serde(rename = "pull-request")]
    PullRequest {
        #[ts(type = "string")]
        codebase_id: Id,
        number: u32,
        /// Where it is, as in `acme/shop #128`.
        title: String,
    },
    /// What stands at the top level of the workspace itself, in no folder.
    Workspace,
    Reminder {
        #[ts(type = "string")]
        id: Id,
        title: String,
    },
    PinnedNote {
        #[ts(type = "string")]
        id: Id,
        title: String,
    },
    Question {
        #[ts(type = "string")]
        id: Id,
        title: String,
    },
}

/// What was done.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(tag = "do", rename_all = "kebab-case", rename_all_fields = "camelCase")]
#[ts(export)]
pub enum Did {
    Create,
    /// The parts of it that say something else since: the fields of an item with `title`, or the properties of a ticket with
    /// `title` and `description`.
    Change {
        parts: Vec<String>,
    },
    /// A ticket was put into another column, whose name this is, and perhaps changed otherwise too.
    MoveTo {
        column: String,
    },
    /// It stands somewhere else in its order.
    Reorder,
    /// An item or a folder was put into the folder of this name, or out of all of them.
    MoveInto {
        #[ts(type = "string | null")]
        folder: Option<String>,
    },
    /// What is in a folder was put in order by name.
    Sort,
    /// A reminder was done, or is to be done after all.
    Finish {
        is_done: bool,
    },
    /// An answer to a question was suggested, and perhaps the question changed otherwise too.
    SuggestAnswer,
    /// The person decided a question so.
    Decide {
        answer: String,
    },
    Reopen,
    Comment,
    ChangeComment,
    AddCriterion,
    ChangeCriterion {
        text: String,
        is_done: bool,
    },
    /// A criterion says this from now on.
    RewordCriterion {
        text: String,
    },
    Link,
    Unlink,
    /// It is on Home from now on, or on the home page of its project.
    Pin {
        page: PinPage,
    },
    Unpin {
        page: PinPage,
    },
    /// Sprints were turned on or off in a tracker, and perhaps it got another name with it.
    UseSprints {
        is_on: bool,
    },
    /// A column of a tracker got this name.
    RenameColumn {
        name: String,
    },
    /// The sprint with this number was planned, changed or started.
    CreateSprint {
        sprint: u32,
    },
    ChangeSprint {
        sprint: u32,
    },
    StartSprint {
        sprint: u32,
    },
    FinishSprint {
        sprint: u32,
    },
    /// An app took back what it had created, so it is gone and nothing says any more what it was called.
    TakeBack {
        what: TakenBack,
    },
}

/// What was created and is gone.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum TakenBack {
    Project,
    Folder,
    Document,
    Canvas,
    Page,
    Tour,
    Scratch,
    Reminder,
    PinnedNote,
    Question,
    Tracker,
    Sprint,
    Story,
    Task,
    Bug,
    Epic,
    Subtask,
    Criterion,
    Comment,
    ReviewComment,
}

/// What a change of a text did.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ChangedText {
    /// The app that did it, or nothing for the person.
    #[ts(type = "string | null")]
    pub app: Option<AppName>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
    pub states: TextStates,
}

/// The text before and after it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(tag = "of", rename_all = "lowercase")]
#[ts(export)]
pub enum TextStates {
    Item {
        before: Box<ItemDetails>,
        after: Box<ItemDetails>,
    },
    Ticket {
        before: Box<TicketText>,
        after: Box<TicketText>,
    },
}
