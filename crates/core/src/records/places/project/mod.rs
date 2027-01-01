//! The projects of each workspace.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line, Text};
pub(in crate::records) use store::{find, project_at, remove, save};

/// The most projects a workspace has, so that its list stays quick to read and to draw.
pub const MOST_PROJECTS: usize = 500;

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
    Blue,
    Teal,
    Green,
    Gold,
    Orange,
    Red,
    Pink,
    Purple,
}

impl Colour {
    /// That of a project for which nobody chose one.
    pub const FIRST: Self = Self::Blue;
}

/// What a person says about a project.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ProjectDetails {
    #[ts(type = "string")]
    pub name: Line<80>,
    /// What the project is about, in the person's own words. It can be empty.
    #[ts(type = "string")]
    pub description: Text<2000>,
    /// What the person asks of every AI app that works for the project. It can be empty, and no app writes it.
    #[ts(type = "string")]
    pub instructions: Text<1000>,
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, from_value, json};

    use super::*;

    #[test]
    fn should_require_a_name_and_take_a_description_that_is_empty() {
        let read = |details| from_value::<ProjectDetails>(details);

        let with = |name: &str, value: Value| {
            let mut details = json!({"name": "First week", "description": "", "instructions": ""});
            details[name] = value;
            read(details)
        };

        assert!(with("description", "For new people.\nShip.".into()).is_ok());
        assert!(with("instructions", "Ask first.\nBe brief.".into()).is_ok());
        assert!(with("description", "".into()).is_ok());
        assert!(with("name", " ".into()).is_err());
        assert!(with("description", json!(["One"])).is_err());
        assert!(with("instructions", "x".repeat(1001).into()).is_err());
        assert!(read(json!({"name": "First week", "description": ""})).is_err());
    }
}
