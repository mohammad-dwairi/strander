//! The items of each project and of each workspace itself: documents, canvases, pages, tours and scratches.

mod comment;
mod formats;
mod operations;
mod store;
mod version;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::database::changes::AppName;
pub use comment::{AnswerChange, CommentAnswer, DocumentComment, MOST_DOCUMENT_COMMENTS, Words};
pub use formats::{
    Background, Bend, Canvas, CanvasColour, CanvasEdge, CanvasNode, Content, Document, GroupNode,
    ItemNode, LineEnd, LineStyle, Look, Page, PageNode, Paper, Scratch, Screens, Shape, ShapeNode,
    Side, TextNode, Tour, TourCode, TourLines, TourPull, TourStep, Width,
};
pub(in crate::records) use store::{find, ids_of, item_at, kind_of, put_item, remove, save};
pub use version::{DocumentAt, Version, VersionOrigin, VersionText, Versions};

/// The most items a project has, and a workspace of its own, so that its contents stay quick to read and to draw.
pub const MOST_ITEMS: usize = 500;

/// An item as the page gets it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Item {
    #[ts(type = "string")]
    pub id: Id,
    /// The project it is in, or nothing for one of the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    /// The folder it is in, or nothing at the top level.
    #[ts(type = "string | null")]
    pub folder_id: Option<Id>,
    /// Where it stands among what is beside it, folders and items alike: the lowest comes first. It counts nothing.
    pub place: u32,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub details: ItemDetails,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// What the page of a pull request says of a tour that leads through it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct TourOfPullRequest {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub title: Line<120>,
}

/// What a list of items says of one.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ItemSummary {
    #[ts(type = "string")]
    pub id: Id,
    /// The folder it is in, or nothing at the top level.
    #[ts(type = "string | null")]
    pub folder_id: Option<Id>,
    /// Where it stands among what is beside it, folders and items alike: the lowest comes first. It counts nothing.
    pub place: u32,
    pub kind: ItemKind,
    #[ts(type = "string")]
    pub title: Line<120>,
    pub revision: u32,
    /// The items it is linked to, each of which names it too.
    #[ts(type = "Array<string>")]
    pub linked: Vec<Id>,
    /// Whether an app wrote a version of it that the person did not look at yet.
    pub has_new_version: bool,
    /// Whether an app answered a comment of it and the person did not look yet.
    pub has_new_answer: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// An item in a list of those that changed last, which says where each is and who wrote in it last.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RecentItem {
    /// The project it is in, or nothing for one of the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    pub item: ItemSummary,
    /// The app that changed it last, or nothing for the person.
    #[ts(type = "string | null")]
    pub app: Option<AppName>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ItemKind {
    Document,
    Canvas,
    Page,
    Tour,
    Scratch,
}

/// What is written in an item. Its texts are Markdown, but for a page, which is HTML.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ItemDetails {
    #[ts(type = "string")]
    pub title: Line<120>,
    pub content: Content,
}

impl ItemKind {
    /// Whether a project has items of this kind, or else a workspace itself, which is Personal or another one.
    pub(in crate::records) fn check_in(
        self,
        project: Option<Id>,
        is_personal: bool,
    ) -> Result<(), RecordError> {
        match self {
            // Only a project has code.
            Self::Tour if project.is_none() => Err(RecordError::TourWithoutProject),
            Self::Scratch if !is_personal || project.is_some() => Err(RecordError::ItemElsewhere),
            _ => Ok(()),
        }
    }
}
