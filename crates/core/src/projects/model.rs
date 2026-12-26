use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::values::{Id, Line};

/// A project as it is kept, and as the page gets it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Project {
    #[ts(type = "string")]
    pub id: Id,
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
    pub goal: Goal,
}

/// The one thing a project is for.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct Goal {
    /// The goal in a sentence, such as "Checkout answers in under 400 ms by 26 February".
    #[ts(type = "string")]
    pub statement: Line<200>,
    /// How far it is, for a goal that a number can tell.
    pub measure: Option<Measure>,
}

/// A number that goes from `start` to `target`, up or down, and where it is now. It may be beyond either.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields, try_from = "MeasureAsWritten")]
#[ts(export)]
pub struct Measure {
    pub start: f64,
    pub current: f64,
    pub target: f64,
    /// What is counted, such as "ms" or "steps ready".
    #[ts(type = "string | null")]
    pub unit: Option<Line<40>>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct MeasureAsWritten {
    start: f64,
    current: f64,
    target: f64,
    unit: Option<Line<40>>,
}

/// The largest number either way that a measure takes. The page writes every number up to it in full.
const LARGEST: f64 = 1e12;

impl TryFrom<MeasureAsWritten> for Measure {
    type Error = &'static str;

    fn try_from(written: MeasureAsWritten) -> Result<Self, Self::Error> {
        let MeasureAsWritten {
            start,
            current,
            target,
            unit,
        } = written;
        if [start, current, target]
            .iter()
            .any(|number| number.is_nan() || number.abs() > LARGEST)
        {
            return Err("a number of the measure is too large");
        }
        if start == target {
            return Err("the measure starts at its target");
        }
        Ok(Self {
            start,
            current,
            target,
            unit,
        })
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, from_value, json};

    use super::*;

    fn measure(start: Value, current: Value, target: Value) -> Result<Measure, serde_json::Error> {
        from_value(json!({"start": start, "current": current, "target": target, "unit": "ms"}))
    }

    #[test]
    fn should_take_a_measure_that_goes_up_or_down() {
        assert!(measure(json!(940), json!(610.5), json!(400)).is_ok());
        assert!(measure(json!(0), json!(-1), json!(9)).is_ok());
        assert!(measure(json!(0), json!(0), json!(1e12)).is_ok());
    }

    #[test]
    fn should_refuse_a_measure_without_a_way_to_go_or_with_a_number_too_large() {
        assert!(measure(json!(4), json!(4), json!(4)).is_err());
        assert!(measure(json!(0), json!(0), json!(1.1e12)).is_err());
        assert!(measure(json!(0), json!(-1.1e12), json!(1)).is_err());
        assert!(measure(json!(0), json!("0"), json!(1)).is_err());
    }

    #[test]
    fn should_require_a_name_and_a_goal() {
        let details = |name: &str, statement: &str| {
            from_value::<ProjectDetails>(
                json!({"name": name, "goal": {"statement": statement, "measure": null}}),
            )
        };

        assert!(details("First week", "A new engineer ships something").is_ok());
        assert!(details(" ", "A new engineer ships something").is_err());
        assert!(details("First week", "").is_err());
        assert!(from_value::<ProjectDetails>(json!({"name": "First week"})).is_err());
    }
}
