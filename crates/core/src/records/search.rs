use super::{ItemKind, TicketKind, TrackerAt};
use crate::values::Id;

/// Something that has the words that were looked for.
#[derive(Debug, Clone, PartialEq)]
pub struct Found {
    pub at: Whereabouts,
    pub kind: FoundKind,
    pub title: String,
    /// The words around the first one that was found in the text, or nothing when they are in the title alone.
    pub excerpt: Option<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum FoundKind {
    Project,
    Item(ItemKind),
    /// With its name, as in `PAY-12`.
    Ticket(TicketKind, String),
}

/// Where a record is.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Whereabouts {
    Project {
        workspace: Id,
        id: Id,
    },
    Item {
        workspace: Id,
        /// Nothing for one of the workspace itself.
        project: Option<Id>,
        id: Id,
    },
    Tracker(TrackerAt),
    Ticket {
        at: TrackerAt,
        id: Id,
    },
}
