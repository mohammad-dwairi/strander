use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::values::{Id, Line, Text};

/// A workspace as it is kept, and as the page gets it. Every project is in exactly one, and nothing is shared between
/// two. Everybody has the one that is called Personal, which is theirs alone, and any number of others.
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
    /// Whether it is Personal. It keeps its name, and scratches and reminders are in it alone. The files of an older Strander
    /// do not say it, because there was none.
    #[serde(default)]
    pub is_personal: bool,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// When an item of a workspace was last saved, or nothing when none ever was.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct LastSaved {
    #[serde(with = "time::serde::rfc3339::option")]
    #[ts(type = "string | null")]
    pub at: Option<OffsetDateTime>,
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
    /// That of every new project, until the person chooses another one.
    pub(super) const FIRST: Self = Self::Blue;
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
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_require_a_name_and_take_a_description_that_is_empty() {
        let read = |details| from_value::<ProjectDetails>(details);

        assert!(
            read(json!({"name": "First week", "description": "For new people.\nShip."})).is_ok()
        );
        assert!(read(json!({"name": "First week", "description": ""})).is_ok());
        assert!(read(json!({"name": " ", "description": "For new people."})).is_err());
        assert!(read(json!({"name": "First week"})).is_err());
        assert!(read(json!({"name": "First week", "description": ["One"]})).is_err());
    }
}
