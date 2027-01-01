//! Finds records by their words and by their ids, wherever they are.

mod operations;
mod store;
mod words;

use serde::Serialize;
use ts_rs::TS;

use crate::foundation::values::Id;
use crate::records::content::item::ItemKind;
use crate::records::tracker::board::{TrackerAt, TrackerKey};
use crate::records::tracker::ticket::TicketKind;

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
    /// With its key.
    Tracker(TrackerKey),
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

impl Whereabouts {
    pub fn workspace(self) -> Id {
        match self {
            Self::Project { workspace, .. } | Self::Item { workspace, .. } => workspace,
            Self::Tracker(at) | Self::Ticket { at, .. } => at.workspace_id,
        }
    }

    /// The project that it is in, or that it is. Nothing for what belongs to none.
    pub fn project(self) -> Option<Id> {
        match self {
            Self::Project { id, .. } => Some(id),
            Self::Item { project, .. } => project,
            Self::Tracker(at) | Self::Ticket { at, .. } => Some(at.project_id),
        }
    }
}

/// What was found in a workspace or in one of its projects, the ones with the words in their names first.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FoundRecords {
    /// None when only one project was looked through.
    pub projects: FoundGroup,
    pub items: FoundGroup,
    /// Trackers and their tickets.
    pub tickets: FoundGroup,
}

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FoundGroup {
    pub records: Vec<FoundRecord>,
    /// Whether there are more.
    pub is_cut: bool,
}

/// A record that has the words, as the page is told of it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FoundRecord {
    #[ts(type = "string")]
    pub id: Id,
    /// The project that it is in, or nothing for a project and for what is in the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    pub what: FoundWhat,
    pub title: String,
    /// The words around the first one that was found in the text, or nothing when they are in the title alone.
    pub excerpt: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
#[ts(export)]
pub enum FoundWhat {
    Project,
    Item {
        kind: ItemKind,
    },
    Tracker {
        key: String,
    },
    Ticket {
        kind: TicketKind,
        /// As in `PAY-12`.
        name: String,
        #[ts(type = "string")]
        tracker_id: Id,
    },
}

impl From<Found> for FoundRecord {
    fn from(found: Found) -> Self {
        let (id, project_id, tracker) = match found.at {
            Whereabouts::Project { id, .. } => (id, None, None),
            Whereabouts::Item { id, project, .. } => (id, project, None),
            Whereabouts::Tracker(at) => (at.id, Some(at.project_id), None),
            Whereabouts::Ticket { at, id } => (id, Some(at.project_id), Some(at.id)),
        };
        let what = match found.kind {
            FoundKind::Project => FoundWhat::Project,
            FoundKind::Item(kind) => FoundWhat::Item { kind },
            FoundKind::Tracker(key) => FoundWhat::Tracker {
                key: key.as_str().to_owned(),
            },
            FoundKind::Ticket(kind, name) => FoundWhat::Ticket {
                kind,
                name,
                tracker_id: tracker.unwrap_or(id),
            },
        };
        Self {
            id,
            project_id,
            what,
            title: found.title,
            excerpt: found.excerpt,
        }
    }
}
