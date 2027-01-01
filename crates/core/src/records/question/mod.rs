//! The questions of each project: what nobody knows yet, and what was decided. Apps ask and suggest, and the person alone decides.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line, List, Text};
use crate::records::database::changes::AppName;
use crate::records::tracker::ticket::Labels;
pub(in crate::records) use store::{delete, find, put_back, remove_all_of};

/// The most questions of a project, with those that are decided.
pub const MOST_QUESTIONS: usize = 1000;

/// The most decisions from before that a question keeps.
const MOST_EARLIER: usize = 20;

/// Something to be decided in a project. It is open until the person decides it, and again once they reopen it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ProjectQuestion {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub details: QuestionDetails,
    /// The answer that somebody suggested last.
    pub suggestion: Option<Suggestion>,
    /// What the person decided, or nothing while it is open.
    pub decision: Option<Decision>,
    /// What they had decided before they reopened it, the last first.
    pub earlier: Vec<Decision>,
    /// The app that asked, or nothing for a person.
    #[ts(type = "string | null")]
    pub author_app: Option<AppName>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// What is asked. Of a question that is decided only the labels change.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct QuestionDetails {
    #[ts(type = "string")]
    pub question: Line<200>,
    /// What one has to know to answer it, as Markdown. It can be empty.
    #[ts(type = "string")]
    pub context: Text<10_000>,
    #[ts(type = "string[]")]
    pub labels: Labels,
    /// The answers there are to choose from. Another one can be given too.
    #[ts(as = "Vec<PossibleAnswer>")]
    pub answers: List<PossibleAnswer, 10>,
    /// The tickets of the project that wait for the answer.
    #[ts(type = "string[]")]
    pub waiting: List<Id, 50>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PossibleAnswer {
    #[ts(type = "string")]
    pub answer: Line<200>,
    /// What it means to choose it. It can be empty.
    #[ts(type = "string")]
    pub means: Text<1000>,
}

/// An answer that is suggested or decided, one of those to choose from or another.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct GivenAnswer {
    #[ts(type = "string")]
    pub answer: Line<200>,
    /// It can be empty.
    #[ts(type = "string")]
    pub why: Text<2000>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct Suggestion {
    pub says: GivenAnswer,
    /// The app that suggests it, or nothing for a person.
    #[ts(type = "string | null")]
    pub app: Option<AppName>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct Decision {
    pub says: GivenAnswer,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub at: OffsetDateTime,
}
