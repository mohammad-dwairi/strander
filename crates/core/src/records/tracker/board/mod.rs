//! The trackers of each project, with their columns.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line};
pub(in crate::records) use store::{
    check_revision, columns_of, find, ids_of, remove, save, save_column, tracker_with,
};
pub(super) use store::{column_of, next_number, tracker_of};

/// The most trackers a project has.
pub const MOST_TRACKERS: usize = 50;

/// Where a tracker is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TrackerAt {
    #[ts(type = "string")]
    pub workspace_id: Id,
    #[ts(type = "string")]
    pub project_id: Id,
    #[ts(type = "string")]
    pub id: Id,
}

/// A board with the work of a project, as it is kept and as the page gets it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Tracker {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes of its details, from 1. A change names the revision it was made on.
    pub revision: u32,
    /// What the names of its tickets begin with, as in `PAY-12`. It stays, because people write these names elsewhere.
    #[ts(type = "string")]
    pub key: TrackerKey,
    pub details: TrackerDetails,
    /// From the left to the right.
    pub columns: Vec<Column>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// What a person says about a tracker.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TrackerDetails {
    #[ts(type = "string")]
    pub name: Line<80>,
    /// Whether the work is planned in sprints. Without them everything is on the board. Nothing is lost when they are
    /// turned off: the sprints and the points are there again when they are turned on.
    pub uses_sprints: bool,
}

/// The letters that the names of a tracker's tickets begin with: two to six, of which the first is no digit.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct TrackerKey(String);

impl TrackerKey {
    /// The key that `text` is, if it is one.
    pub fn parse(text: &str) -> Option<Self> {
        let is_key = (2..=6).contains(&text.len())
            && text.starts_with(|sign: char| sign.is_ascii_uppercase())
            && (text.chars()).all(|sign| sign.is_ascii_uppercase() || sign.is_ascii_digit());
        is_key.then(|| Self(text.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// The name of the ticket with this number, such as `PAY-12`.
    pub fn ticket_name(&self, number: u32) -> String {
        format!("{}-{number}", self.0)
    }
}

impl<'de> Deserialize<'de> for TrackerKey {
    fn deserialize<D: serde::Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?).ok_or_else(|| {
            serde::de::Error::custom("a key is not two to six capital letters and digits")
        })
    }
}

/// A column of a board. A ticket is in one of them, and that is its status.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Column {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub name: Line<40>,
    /// What the column says of a ticket, whatever its name is.
    pub meaning: ColumnMeaning,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum ColumnMeaning {
    ToDo,
    Doing,
    Done,
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_take_a_key_of_capital_letters_and_digits() {
        for key in ["PAY", "AB", "Q2", "ABCDEF"] {
            assert!(from_value::<TrackerKey>(json!(key)).is_ok(), "{key}");
        }
        for other in ["", "A", "pay", "2Q", "ABCDEFG", "PA-Y", "PA Y", "ÄB"] {
            assert!(from_value::<TrackerKey>(json!(other)).is_err(), "{other}");
        }
    }
}
