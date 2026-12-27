use std::collections::HashSet;

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use ts_rs::TS;

use crate::values::Line;

/// A branch that can be checked out.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Branch {
    #[ts(type = "string")]
    pub name: BranchName,
    /// Whether it is one of a remote that is not here yet, such as `origin/main`.
    pub is_remote: bool,
}

/// The name of a branch. Git has more rules for one, but never takes this for an option.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct BranchName(Line<250>);

impl BranchName {
    fn parse(text: &str) -> Result<Self, String> {
        if text.starts_with('-') {
            return Err("the name of a branch starts with a dash".into());
        }
        Line::parse(text).map(Self)
    }

    pub fn as_str(&self) -> &str {
        self.0.as_str()
    }
}

impl<'de> Deserialize<'de> for BranchName {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(String::deserialize(deserializer)?.trim()).map_err(D::Error::custom)
    }
}

impl Branch {
    /// Reads the full name of each branch, and of what it stands for when it is only another name.
    pub(super) fn parse_all(output: &[u8]) -> Vec<Self> {
        let output = String::from_utf8_lossy(output);
        let names = || (output.lines()).filter_map(|line| line.strip_suffix('\0'));
        let here: HashSet<_> = names()
            .filter_map(|name| name.strip_prefix("refs/heads/"))
            .collect();
        let branches = names().filter_map(|name| {
            let (name, is_remote) = match name.strip_prefix("refs/heads/") {
                Some(name) => (name, false),
                None => (name.strip_prefix("refs/remotes/")?, true),
            };
            if is_remote && here.contains(name.split_once('/')?.1) {
                return None;
            }
            let name = BranchName::parse(name).ok()?;
            Some(Self { name, is_remote })
        });
        branches.collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_list_a_branch_of_a_remote_only_while_it_is_not_here() {
        let output = "refs/heads/main\0\nrefs/remotes/origin/HEAD\0refs/remotes/origin/main\n\
                      refs/remotes/origin/main\0\nrefs/remotes/origin/a/b\0\n";

        let branches = Branch::parse_all(output.as_bytes());

        let names = (branches.iter()).map(|branch| (branch.name.as_str(), branch.is_remote));
        assert_eq!(
            names.collect::<Vec<_>>(),
            [("main", false), ("origin/a/b", true)]
        );
    }

    #[test]
    fn should_never_take_an_option_for_a_name() {
        for name in ["--force", "-f", " -f", "", "a\nb"] {
            let name = serde_json::json!(name);
            assert!(
                serde_json::from_value::<BranchName>(name.clone()).is_err(),
                "{name}"
            );
        }
    }
}
