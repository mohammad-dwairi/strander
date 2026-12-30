use serde::Deserialize;

use super::CheckState;
use crate::foundation::values::turns_direction;

/// The longest title or name that is shown, in characters.
const LONGEST_LINE: usize = 500;

// What GitHub answers, as far as it is asked for.

#[derive(Deserialize)]
pub(super) struct Nodes<T> {
    nodes: Vec<Option<T>>,
}

impl<T> Nodes<T> {
    pub(super) fn all(self) -> impl Iterator<Item = T> {
        self.nodes.into_iter().flatten()
    }
}

/// A part of a list that can be longer.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Page<T> {
    page_info: PageInfo,
    nodes: Vec<Option<T>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", default)]
#[derive(Default)]
struct PageInfo {
    has_next_page: bool,
    has_previous_page: bool,
}

impl<T> Page<T> {
    /// What is in it. `is_cut` learns whether there is more.
    pub(super) fn all(self, is_cut: &mut bool) -> impl Iterator<Item = T> {
        *is_cut |= self.page_info.has_next_page || self.page_info.has_previous_page;
        self.nodes.into_iter().flatten()
    }
}

/// Who made something. Nobody when their account is gone.
#[derive(Deserialize)]
pub(super) struct Actor {
    pub(super) login: String,
}

/// The name that GitHub itself shows for an account that is gone.
pub(super) fn name_of(actor: Option<Actor>) -> String {
    actor.map_or("ghost".into(), |actor| line(&actor.login))
}

/// A text of somebody else in one line, without what nobody sees or what turns its direction.
pub(in crate::code::github) fn line(text: &str) -> String {
    let signs = text.chars().filter(|sign| !turns_direction(*sign));
    let signs = signs.map(|sign| if sign.is_control() { ' ' } else { sign });
    signs.take(LONGEST_LINE).collect()
}

#[derive(Clone, Copy, PartialEq, Eq, Deserialize)]
pub(super) enum Mergeable {
    #[serde(rename = "MERGEABLE")]
    Yes,
    #[serde(rename = "CONFLICTING")]
    Conflicting,
    #[serde(other)]
    Unknown,
}

/// What the words of GitHub for a check come to.
pub(super) fn check_state(state: &str) -> CheckState {
    match state {
        "SUCCESS" => CheckState::Passed,
        "NEUTRAL" | "SKIPPED" | "STALE" => CheckState::Skipped,
        "PENDING" | "EXPECTED" => CheckState::Running,
        _ => CheckState::Failed,
    }
}
