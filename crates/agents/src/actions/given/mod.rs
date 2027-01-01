//! The values that actions are given, checked.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::{Day, DayTime, Line, Text};
use strander_core::records::CommentText;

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
pub(crate) fn text<const MAX: usize>(field: &str, given: &str) -> Result<Text<MAX>, Refusal> {
    Refusal::of(field, Text::parse(&given.replace("\r\n", "\n")))
}

/// A comment on a ticket or on lines of a pull request, which every action takes as `text`.
pub(super) fn comment(given: &str) -> Result<CommentText, Refusal> {
    Refusal::of("text", CommentText::try_from(text("text", given)?))
}

/// The start of `text`, in one line.
pub(super) fn cut(text: &str, most: usize) -> String {
    let words = text.split_whitespace().collect::<Vec<_>>().join(" ");
    match words.char_indices().nth(most) {
        Some((end, _)) => format!("{}…", &words[..end]),
        None => words,
    }
}
