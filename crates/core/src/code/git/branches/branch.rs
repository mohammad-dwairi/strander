use std::collections::HashSet;

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use ts_rs::TS;

use crate::foundation::values::Line;

/// A branch, here or of a remote.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Branch {
    #[ts(type = "string")]
    pub name: BranchName,
    /// Whether it is one of a remote, such as `origin/main`.
    pub is_remote: bool,
    /// Whether a branch of its name is here. One of a remote that is not can be checked out.
    pub is_here: bool,
    /// The hash of its last commit.
    pub head: String,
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
    /// Reads the full name of each branch, what it stands for when it is only another name, and the hash of its last commit.
    pub(super) fn parse_all(output: &[u8]) -> Vec<Self> {
        let output = String::from_utf8_lossy(output);
        let lines = || {
            (output.lines()).filter_map(|line| {
                let (name, rest) = line.split_once('\0')?;
                Some((name, rest.strip_prefix('\0')?))
            })
        };
        let here: HashSet<_> = lines()
            .filter_map(|(name, _)| name.strip_prefix("refs/heads/"))
            .collect();
        let branches = lines().filter_map(|(name, head)| {
            let (name, is_remote) = match name.strip_prefix("refs/heads/") {
                Some(name) => (name, false),
                None => (name.strip_prefix("refs/remotes/")?, true),
            };
            let is_here = !is_remote || here.contains(name.split_once('/')?.1);
            Some(Self {
                name: BranchName::parse(name).ok()?,
                is_remote,
                is_here,
                head: head.to_owned(),
            })
        });
        branches.collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_say_which_branches_of_a_remote_are_here() {
        let output = "refs/heads/main\0\0one\nrefs/remotes/origin/HEAD\0refs/remotes/origin/main\0one\n\
                      refs/remotes/origin/main\0\0one\nrefs/remotes/origin/a/b\0\0two\n";

        let branches = Branch::parse_all(output.as_bytes());

        let names = (branches.iter())
            .map(|branch| (branch.name.as_str(), branch.is_remote, branch.is_here));
        assert_eq!(
            names.collect::<Vec<_>>(),
            [
                ("main", false, true),
                ("origin/main", true, true),
                ("origin/a/b", true, false)
            ]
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
