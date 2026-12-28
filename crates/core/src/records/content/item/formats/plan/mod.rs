//! What a plan is made of: the same sections in the same order, also the empty ones.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::look::Look;
use crate::foundation::values::{Line, List, Text};

/// A plan. Each section can be empty, so that what is written so far is always kept.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Plan {
    #[ts(type = "string")]
    pub goal: Text<10_000>,
    #[ts(type = "string")]
    pub approach: Text<10_000>,
    #[ts(as = "Vec<Decision>")]
    pub decisions: List<Decision, 50>,
    /// In the order they are taken.
    #[ts(type = "Array<string>")]
    pub steps: List<Line<300>, 100>,
    #[ts(type = "string")]
    pub open_questions: Text<10_000>,
    #[serde(default, skip_serializing_if = "Look::is_default")]
    #[ts(optional, as = "Option<Look>")]
    pub look: Look,
}

/// Something that was decided in a plan.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Decision {
    /// Nothing until the person has written it.
    #[ts(type = "string | null")]
    pub title: Option<Line<200>>,
    #[ts(type = "string")]
    pub why: Text<2000>,
    /// What was not chosen. It can be empty.
    #[ts(type = "string")]
    pub instead_of: Text<2000>,
}

impl Decision {
    pub(super) fn is_finished(&self) -> bool {
        self.title.is_some() && !self.why.as_str().is_empty()
    }
}
