use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use super::TicketSummary;
use crate::values::{Day, Id, Line, Text};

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

/// A tracker as a list has it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct TrackerSummary {
    pub tracker: Tracker,
    /// How many of its tickets are not done, without the epics and the subtasks.
    pub open: u32,
}

/// A tracker with all that its board and its backlog show.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Board {
    pub tracker: Tracker,
    /// The oldest first.
    pub sprints: Vec<Sprint>,
    /// In the order of the person, which is one for the whole tracker.
    pub tickets: Vec<TicketSummary>,
}

/// A few weeks in which chosen tickets are to be done.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Sprint {
    #[ts(type = "string")]
    pub id: Id,
    /// Its name, as in `Sprint 3`.
    #[serde(rename = "number")]
    pub sprint_number: u32,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub details: SprintDetails,
    pub state: SprintState,
    /// What was done when it was finished.
    pub result: Option<SprintResult>,
}

/// What a person says about a sprint.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct SprintDetails {
    #[ts(type = "string")]
    pub goal: Text<300>,
    #[serde(deserialize_with = "Option::deserialize")]
    pub days: Option<SprintDays>,
}

/// The first and the last day of a sprint.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(try_from = "UncheckedDays")]
#[ts(export)]
pub struct SprintDays {
    #[ts(type = "string")]
    first: Day,
    #[ts(type = "string")]
    last: Day,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UncheckedDays {
    first: Day,
    last: Day,
}

impl TryFrom<UncheckedDays> for SprintDays {
    type Error = &'static str;

    fn try_from(UncheckedDays { first, last }: UncheckedDays) -> Result<Self, Self::Error> {
        if first > last {
            return Err("a sprint ends before it starts");
        }
        Ok(Self { first, last })
    }
}

/// Only one sprint of a tracker runs at a time.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum SprintState {
    Planned,
    Running,
    Finished,
}

/// What a sprint had in it when it was finished, which its tickets do not tell any more: the ones that were not done
/// went elsewhere.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct SprintResult {
    pub tickets: u32,
    pub tickets_done: u32,
    pub points: u32,
    pub points_done: u32,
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

    #[test]
    fn should_refuse_a_sprint_that_ends_before_it_starts() {
        let read = |first, last| {
            let days = json!({"first": first, "last": last});
            from_value::<SprintDetails>(json!({"goal": "", "days": days})).is_ok()
        };

        assert!(read("2027-01-04", "2027-01-17"));
        assert!(read("2027-01-04", "2027-01-04"));
        assert!(!read("2027-01-04", "2027-01-03"));
        assert!(from_value::<SprintDetails>(json!({"goal": "", "days": null})).is_ok());
        assert!(from_value::<SprintDetails>(json!({"goal": ""})).is_err());
    }
}
