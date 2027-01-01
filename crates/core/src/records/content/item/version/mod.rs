//! The versions of a document: whole copies of its text, each with who wrote it and what it is called, as long as the document
//! is there. They are one line from the first to the last. What an app changes becomes one by itself and the person makes
//! the others, so that typing makes none. What an app writes after the person commented is another version. Whatever somebody typed is a version before an app or an older version takes its
//! place, so that no text is ever lost.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line, Text};
use crate::records::database::changes::AppName;
pub(super) use store::{begin, check_document, follow, last_number, remove_all_of};

/// A version as a list has it, without its text.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Version {
    /// Counts the versions of the document, from 1.
    pub number: u32,
    /// The app that wrote it, or nothing for the person.
    #[ts(type = "string | null")]
    pub app: Option<AppName>,
    pub origin: VersionOrigin,
    /// What the person called it, or what the app says that it changed.
    #[ts(type = "string | null")]
    pub name: Option<Line<120>>,
    /// Whether an app wrote it and the person did not look at it yet.
    pub is_new: bool,
    /// When it got the text that it has.
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
}

/// What made a version.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(tag = "how", rename_all = "lowercase")]
#[ts(export)]
pub enum VersionOrigin {
    /// The person saved it.
    Saved,
    /// It is what was typed until something else took its place.
    Typed,
    /// An app wrote it, in one go or in several that followed each other.
    Written,
    /// The person went back to the version `to`.
    Back { to: u32 },
}

/// Every version of a document, the last one first.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Versions {
    pub versions: Vec<Version>,
    /// Whether the document says something else by now than the last one, or has none.
    pub is_typed_since: bool,
}

/// What a document said at a version.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct VersionText {
    pub number: u32,
    #[ts(type = "string")]
    pub text: Text<50_000>,
}

/// The document whose versions are meant.
#[derive(Debug, Clone, Copy)]
pub struct DocumentAt {
    pub workspace: Id,
    pub project: Option<Id>,
    pub id: Id,
}
