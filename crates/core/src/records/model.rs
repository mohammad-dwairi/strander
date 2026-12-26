use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::values::{Id, Line};

/// A workspace as it is kept, and as the page gets it. Every project is in exactly one, and nothing is shared between
/// two.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Workspace {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    #[ts(type = "string")]
    pub name: Line<80>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// A project as it is kept, and as the page gets it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Project {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub workspace_id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub colour: Colour,
    pub details: ProjectDetails,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// The colour of a project's mark, which tells it from the others at a glance.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum Colour {
    Teal,
    Purple,
    Red,
    Blue,
}

impl Colour {
    pub(super) const ALL: [Self; 4] = [Self::Teal, Self::Purple, Self::Red, Self::Blue];
}

/// What a person says about a project.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ProjectDetails {
    #[ts(type = "string")]
    pub name: Line<80>,
    /// The one thing the project is for, in a sentence.
    #[ts(type = "string")]
    pub goal: Line<200>,
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_require_a_name_and_one_goal() {
        let read = |details| from_value::<ProjectDetails>(details);

        assert!(read(json!({"name": "First week", "goal": "A new engineer ships"})).is_ok());
        assert!(read(json!({"name": " ", "goal": "A new engineer ships"})).is_err());
        assert!(read(json!({"name": "First week", "goal": ""})).is_err());
        assert!(read(json!({"name": "First week"})).is_err());
        assert!(read(json!({"name": "First week", "goal": ["One", "Two"]})).is_err());
    }
}
