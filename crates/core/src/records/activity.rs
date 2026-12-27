use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use super::{AppName, ItemDetails, ItemKind, TicketKind, TicketText};
use crate::values::Id;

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
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
}

/// The item or the ticket that something was done in.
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
}

/// What was done.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(tag = "do", rename_all = "kebab-case", rename_all_fields = "camelCase")]
#[ts(export)]
pub enum Did {
    Create,
    /// The parts of it that say something else since: the sections of an item with `title`, or the properties of a ticket with
    /// `title` and `description`.
    Change {
        parts: Vec<String>,
    },
    /// A ticket was put into another column, whose name this is, and perhaps changed otherwise too.
    MoveTo {
        column: String,
    },
    /// A ticket stands somewhere else in its order.
    Reorder,
    Comment,
    AddCriterion,
    ChangeCriterion {
        text: String,
        is_done: bool,
    },
    Link,
    Unlink,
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
