//! What each action takes. The words here are what an AI reads.
//! What is around the items: projects, folders and their order, reminders, announcements, and what an app did before.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::{Day, DayTime, Line, List, Text};

use super::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct Nothing {}

/// The time that an app gave, or none for an empty text.
pub(super) fn time(given: &str) -> Result<Option<DayTime>, Refusal> {
    if given.is_empty() {
        return Ok(None);
    }
    Refusal::of(
        "time",
        DayTime::parse(given).ok_or("it is no time such as 09:30, from 00:00 to 23:59"),
    )
    .map(Some)
}

pub(super) fn day(field: &str, given: &str) -> Result<Day, Refusal> {
    Refusal::of(
        field,
        Day::parse(given).ok_or("it is no day such as 2027-01-11"),
    )
}

pub(crate) fn line<const MAX: usize>(field: &str, given: &str) -> Result<Line<MAX>, Refusal> {
    Refusal::of(field, Line::parse(given))
}

/// A text with the line ends that Strander has.
pub(crate) fn text<const MAX: usize>(
    field: &str,
    given: Option<&str>,
) -> Result<Text<MAX>, Refusal> {
    let given = given.unwrap_or_default().replace("\r\n", "\n");
    Refusal::of(field, Text::parse(&given))
}

pub(super) fn list<T, const MAX: usize>(field: &str, all: Vec<T>) -> Result<List<T, MAX>, Refusal> {
    let checked = List::try_from(all);
    Refusal::of(field, checked)
}
