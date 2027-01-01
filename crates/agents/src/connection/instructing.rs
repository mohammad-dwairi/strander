//! Which AI was given the instructions of which project, so that it has them before it changes something there, and not with
//! every answer.

use std::collections::HashMap;
use std::time::{Duration, Instant};

use strander_core::foundation::values::Id;
use strander_core::records::Project;

use crate::actions;

/// After how many answers about a project an AI gets its instructions again. Apps shorten what was said long ago, or begin anew on
/// the same connection, and tell nobody.
const ANSWERS_UNTIL_AGAIN: u32 = 20;

/// After how long it gets them again with its next answer, because it can have done much else meanwhile.
const TIME_UNTIL_AGAIN: Duration = Duration::from_secs(30 * 60);

/// What was given on one connection, by who it was given to and the project.
#[derive(Default)]
pub(super) struct Given(HashMap<(Id, Id), Last>);

struct Last {
    words: String,
    answers: u32,
    at: Instant,
}

/// What goes with an answer.
#[derive(Debug, Default, PartialEq)]
pub(super) struct ToGive {
    pub(super) words: Option<String>,
    /// Whether the AI did not know it, so that it has to read it before it changes something.
    pub(super) is_new: bool,
}

impl Given {
    /// Notes that `to` got the instructions of the project.
    pub(super) fn note(&mut self, to: Id, project: &Project, at: Instant) {
        let last = Last {
            words: project.details.instructions.as_str().to_owned(),
            answers: 0,
            at,
        };
        self.0.insert((to, project.id), last);
    }

    /// What `to` has to be given with an answer about `projects`. It is noted as given.
    pub(super) fn give(&mut self, to: Id, projects: &[Project], at: Instant) -> ToGive {
        let mut is_new = false;
        let mut words = Vec::new();
        for project in projects {
            let now = project.details.instructions.as_str();
            let last = self.0.get_mut(&(to, project.id));
            let knows = last.as_ref().map_or("", |last| last.words.as_str()) == now;
            if let Some(last) = last
                && knows
            {
                last.answers += 1;
                let is_fresh = at.saturating_duration_since(last.at) < TIME_UNTIL_AGAIN;
                if last.answers < ANSWERS_UNTIL_AGAIN && is_fresh {
                    continue;
                }
            }
            if now.is_empty() {
                if self.0.remove(&(to, project.id)).is_some() {
                    words.push(actions::words_without(project));
                }
                continue;
            }
            is_new |= !knows;
            words.push(actions::words(project));
            self.note(to, project, at);
        }
        ToGive {
            words: (!words.is_empty()).then(|| words.join("\n\n")),
            is_new,
        }
    }

    /// Takes back that `to` was given anything of `projects`, because the answer never came.
    pub(super) fn forget(&mut self, to: Id, projects: &[Project]) {
        for project in projects {
            self.0.remove(&(to, project.id));
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    fn project(instructions: &str) -> Project {
        from_value(json!({
            "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f", "workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00",
            "revision": 1, "colour": "blue", "createdAt": "2027-01-01T10:00:00Z", "updatedAt": "2027-01-01T10:00:00Z",
            "details": { "name": "Payments", "description": "", "instructions": instructions },
        }))
        .unwrap()
    }

    #[test]
    fn should_give_them_once_to_each_and_again_when_they_change_or_after_a_while() {
        let (mut given, one, other) = (Given::default(), Id::new(), Id::new());
        let start = Instant::now();
        let has_at = |given: &mut Given, to, text: &str, at| {
            let gives = given.give(to, &[project(text)], at);
            (gives.words.is_some(), gives.is_new)
        };
        let has = |given: &mut Given, to, text: &str| has_at(given, to, text, start);

        assert_eq!(has(&mut given, one, ""), (false, false));
        assert_eq!(has(&mut given, one, "Ask first."), (true, true));
        assert_eq!(has(&mut given, one, "Ask first."), (false, false));
        assert_eq!(has(&mut given, other, "Ask first."), (true, true));
        assert_eq!(has(&mut given, one, "Ask twice."), (true, true));
        for _ in 1..ANSWERS_UNTIL_AGAIN {
            assert_eq!(has(&mut given, one, "Ask twice."), (false, false));
        }
        assert_eq!(has(&mut given, one, "Ask twice."), (true, false));
        assert_eq!(has(&mut given, one, "Ask twice."), (false, false));
        let later = start + TIME_UNTIL_AGAIN;
        assert_eq!(has_at(&mut given, one, "Ask twice.", later), (true, false));
        assert_eq!(has_at(&mut given, one, "Ask twice.", later), (false, false));
        let without = given.give(one, &[project("")], later).words.unwrap();
        assert!(without.contains("took back"));
        assert_eq!(has(&mut given, one, ""), (false, false));
    }
}
