use serde::Deserialize;

use super::{CheckState, Label};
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

/// A branch as it is named here: with its owner when that is in another repository.
pub(super) fn branch_of(name: &str, owner: Option<Actor>, is_elsewhere: bool) -> String {
    let name = line(name);
    if is_elsewhere {
        format!("{}:{name}", name_of(owner))
    } else {
        name
    }
}

#[derive(Deserialize)]
pub(super) struct LabelOnGitHub {
    name: String,
    color: String,
}

/// The labels, without a colour that is none.
pub(super) fn labels_of(labels: Option<Nodes<LabelOnGitHub>>) -> Vec<Label> {
    let all = labels.into_iter().flat_map(Nodes::all);
    all.map(|LabelOnGitHub { name, color }| Label {
        name: line(&name),
        color: Some(color)
            .filter(|color| color.len() == 6 && color.bytes().all(|sign| sign.is_ascii_hexdigit())),
    })
    .collect()
}

/// The last review of a person that decides something.
#[derive(Deserialize)]
pub(super) struct Opinion {
    author: Option<Actor>,
    state: String,
}

/// Who approved it, and did not take that back since.
pub(super) fn approved_by(opinions: Option<Nodes<Opinion>>) -> Vec<String> {
    let all = opinions.into_iter().flat_map(Nodes::all);
    all.filter(|one| one.state == "APPROVED")
        .map(|one| name_of(one.author))
        .collect()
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
