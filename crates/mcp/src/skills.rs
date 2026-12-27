//! The skills that Strander brings to an app: how to do a whole piece of work with its actions. Each is a folder of `skills/`
//! and is built in, so an app always has the ones that fit the actions beside them. An app that knows no skills has the actions
//! all the same, so nothing depends on one.

use rmcp::model::{Skill, SkillFrontmatter, SkillResource, SkillResources};

struct Source {
    name: &'static str,
    text: &'static str,
}

macro_rules! sources {
    ($($name:literal),*) => {
        [$(Source {
            name: $name,
            text: include_str!(concat!("../skills/", $name, "/SKILL.md")),
        }),*]
    };
}

const SOURCES: [Source; 6] = sources![
    "draw-on-canvas",
    "plan-the-work",
    "plan-to-tickets",
    "review-pull-request",
    "work-as-a-team",
    "work-on-ticket"
];

pub(crate) fn all() -> Vec<Skill> {
    SOURCES.iter().map(Source::skill).collect()
}

/// The skill at `uri`, or its text.
pub(crate) fn find(uri: &str) -> Option<(Skill, &'static str)> {
    let source = SOURCES.iter().find(|source| source.uri() == uri)?;
    Some((source.skill(), source.text))
}

impl Source {
    fn uri(&self) -> String {
        format!("skill://{}/SKILL.md", self.name)
    }

    fn skill(&self) -> Skill {
        let uri = self.uri();
        let file = SkillResource::from_bytes(uri.as_str(), self.text.as_bytes());
        let front = SkillFrontmatter::new(self.name, self.description());
        Skill::new(uri, front, SkillResources::Files(vec![file]))
    }

    /// What its first lines say of when to use it. They hold the name and this alone, as a test checks.
    fn description(&self) -> &'static str {
        let lines = self.text.lines();
        lines
            .filter_map(|line| line.strip_prefix("description: "))
            .next()
            .unwrap_or_default()
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;
    use std::fs;
    use std::path::Path;

    use strander_agents::actions;

    use super::*;

    /// The words of `text` between backticks.
    fn named(text: &str) -> impl Iterator<Item = &str> {
        text.split('`').skip(1).step_by(2)
    }

    #[test]
    fn should_bring_every_skill_of_the_folder() {
        let folder = Path::new(env!("CARGO_MANIFEST_DIR")).join("skills");
        let there: HashSet<_> = fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();
        let brought: HashSet<_> = SOURCES
            .iter()
            .map(|source| source.name.to_owned())
            .collect();

        assert_eq!(there, brought);
    }

    #[test]
    fn should_say_at_the_top_of_each_what_it_is_for() {
        for source in &SOURCES {
            let lines: Vec<_> = source.text.lines().take(4).collect();

            assert_eq!(lines[0], "---");
            assert_eq!(lines[1], format!("name: {}", source.name));
            assert_eq!(lines[2], format!("description: {}", source.description()));
            assert_eq!(lines[3], "---");
            // Such a sign would mean something else to whoever reads these lines as YAML.
            assert!(!source.description().contains(": "), "{}", source.name);
            assert!(!source.description().is_empty());
            source.skill().validate().unwrap();
        }
    }

    #[test]
    fn should_name_nothing_that_the_actions_do_not_have() {
        let mut known = HashSet::from(["working".to_owned(), "finished".to_owned()]);
        for action in actions::all() {
            known.insert(action.name.to_owned());
            known.extend(
                action.takes["properties"]
                    .as_object()
                    .unwrap()
                    .keys()
                    .cloned(),
            );
        }

        for source in &SOURCES {
            for word in named(source.text) {
                assert!(known.contains(word), "{} names {word}", source.name);
            }
            // An action that is written without its signs would not be checked.
            let plain = source.text.split('`').step_by(2);
            assert!(
                plain.into_iter().all(|text| !text.contains('_')),
                "{}",
                source.name
            );
        }
    }
}
