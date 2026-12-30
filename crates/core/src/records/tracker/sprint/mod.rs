//! The sprints of a tracker by themselves. What is done with one and its tickets is in [`planning`](super::planning).

mod store;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::foundation::values::{Day, Id, Text};
pub(super) use store::{create, no_details};
pub(in crate::records) use store::{find, of_tracker, remove, running, save, tracker_of};

/// The most sprints a tracker has, with the finished ones.
pub const MOST_SPRINTS: usize = 500;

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
