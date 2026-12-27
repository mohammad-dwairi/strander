use std::collections::BTreeMap;

use serde::Serialize;
use ts_rs::TS;

use crate::code::Way;

/// The most changed files that are listed, and the most ignored ones.
pub(super) const MOST: usize = 5_000;

/// What is checked out in a repository, and what was changed since the last commit.
#[derive(Debug, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GitState {
    /// The name of the last commit, or nothing before the first one.
    pub head: Option<String>,
    /// Nothing when a commit is checked out and no branch.
    pub branch: Option<String>,
    /// The branch of a remote that this one follows.
    pub upstream: Option<String>,
    /// How many commits it has that the remote has not, and the other way round, as far as was fetched.
    pub ahead: u32,
    pub behind: u32,
    /// By their ways.
    pub changes: Vec<GitChange>,
    /// Whether more was changed than is listed.
    pub is_cut: bool,
    /// The files and the folders that Git ignores, by their ways. What is in such a folder is not named.
    #[ts(type = "string[]")]
    pub ignored: Vec<Way>,
    /// Whether a merge, a rebase or the like waits for the person to go on with it.
    pub is_half_done: bool,
}

/// A file that is not as the last commit has it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GitChange {
    #[ts(type = "string")]
    pub path: Way,
    pub kind: ChangeKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ChangeKind {
    /// Git was never told of it.
    Untracked,
    Added,
    Modified,
    Removed,
    /// Two sides changed it, and nobody has said yet what stays.
    Conflicted,
}

impl GitState {
    pub(super) fn kind_of(&self, way: &Way) -> Option<ChangeKind> {
        let change = self.changes.iter().find(|change| change.path == *way);
        change.map(|change| change.kind)
    }

    /// Reads what `git status --porcelain=v2 --branch -z` says. The last entry of an answer that was cut is left out.
    pub(super) fn parse(output: &[u8], is_cut: bool) -> Self {
        let mut state = Self::default();
        let mut changes = BTreeMap::new();
        // Git names what is ignored after everything else.
        let mut is_changes_end = false;
        let end = output.iter().rposition(|byte| *byte == 0).unwrap_or(0);
        for entry in output[..end].split(|byte| *byte == 0) {
            // The page cannot name a file whose name is no text.
            let Ok(entry) = str::from_utf8(entry) else {
                continue;
            };
            if let Some(line) = entry.strip_prefix("# ") {
                state.read_header(line);
            } else if let Some(path) = entry.strip_prefix("! ") {
                // A folder ends with a slash.
                if state.ignored.len() < MOST
                    && let Ok(way) = Way::parse(path.trim_end_matches('/'))
                {
                    state.ignored.push(way);
                }
                is_changes_end = true;
            } else if let Some((path, kind)) = change(entry)
                && let Ok(way) = Way::parse(path)
            {
                // A file that Git was told to forget and that is still there is listed twice.
                let kind = match (changes.get(path), kind) {
                    (Some(ChangeKind::Removed), ChangeKind::Untracked) => ChangeKind::Modified,
                    _ => kind,
                };
                changes.insert(way.as_str().to_owned(), kind);
            }
        }
        state.is_cut = (is_cut && !is_changes_end) || changes.len() > MOST;
        state.changes = (changes.into_iter())
            .take(MOST)
            .filter_map(|(path, kind)| {
                let path = Way::parse(&path).ok()?;
                Some(GitChange { path, kind })
            })
            .collect();
        state
    }

    fn read_header(&mut self, line: &str) {
        let Some((name, value)) = line.split_once(' ') else {
            return;
        };
        match name {
            "branch.oid" if value != "(initial)" => self.head = Some(value.to_owned()),
            "branch.head" if value != "(detached)" => self.branch = Some(value.to_owned()),
            "branch.upstream" => self.upstream = Some(value.to_owned()),
            "branch.ab" => {
                let mut counts = (value.split(' ')).map(|count| count[1..].parse().unwrap_or(0));
                self.ahead = counts.next().unwrap_or(0);
                self.behind = counts.next().unwrap_or(0);
            }
            _ => {}
        }
    }
}

/// The path of an entry, and how the file differs from the last commit, whatever of it is staged.
fn change(entry: &str) -> Option<(&str, ChangeKind)> {
    let (sign, rest) = entry.split_once(' ')?;
    match sign {
        "?" => Some((rest, ChangeKind::Untracked)),
        // 1 XY sub mH mI mW hH hI path
        "1" => {
            let staged = rest.chars().next()?;
            let on_disk = rest.chars().nth(1)?;
            let path = rest.splitn(8, ' ').nth(7)?;
            let kind = match (staged, on_disk) {
                // It came and went without a commit.
                ('A', 'D') => return None,
                ('A', _) | ('.', 'A') => ChangeKind::Added,
                (_, 'D') | ('D', _) => ChangeKind::Removed,
                _ => ChangeKind::Modified,
            };
            Some((path, kind))
        }
        // u XY sub m1 m2 m3 mW h1 h2 h3 path
        "u" => Some((rest.splitn(10, ' ').nth(9)?, ChangeKind::Conflicted)),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FILE: &str = "N... 100644 100644 100644 e69de29 e69de29";

    #[test]
    fn should_read_the_branch_and_what_was_changed() {
        let output = [
            "# branch.oid 1234",
            "# branch.head faster checkout",
            "# branch.upstream origin/main",
            "# branch.ab +2 -13",
            &format!("1 .M {FILE} src/a b.rs"),
            &format!("1 AM {FILE} new.rs"),
            &format!("1 AD {FILE} gone.rs"),
            &format!("1 .D {FILE} old.rs"),
            &format!("1 D. {FILE} forgotten.rs"),
            "u UU N... 100644 100644 100644 100644 1 2 3 both.rs",
            "? forgotten.rs",
            "? notes.txt",
            "? .git/config",
            "",
        ]
        .join("\0");

        let state = GitState::parse(output.as_bytes(), false);

        assert_eq!(state.head.as_deref(), Some("1234"));
        assert_eq!(state.branch.as_deref(), Some("faster checkout"));
        assert_eq!(state.upstream.as_deref(), Some("origin/main"));
        assert_eq!((state.ahead, state.behind), (2, 13));
        let changes = (state.changes.iter()).map(|GitChange { path, kind }| (path.as_str(), *kind));
        assert_eq!(
            changes.collect::<Vec<_>>(),
            [
                ("both.rs", ChangeKind::Conflicted),
                ("forgotten.rs", ChangeKind::Modified),
                ("new.rs", ChangeKind::Added),
                ("notes.txt", ChangeKind::Untracked),
                ("old.rs", ChangeKind::Removed),
                ("src/a b.rs", ChangeKind::Modified),
            ]
        );
    }

    #[test]
    fn should_leave_out_the_half_of_an_entry_that_was_cut() {
        let state = GitState::parse(b"# branch.oid (initial)\0? one\0? tw", true);

        assert_eq!(state.head, None);
        assert_eq!(state.changes.len(), 1);
        assert!(state.is_cut);
    }

    #[test]
    fn should_have_every_change_when_only_what_is_ignored_was_cut() {
        let state = GitState::parse(b"? one\0! target/\0! a/b.log\0! c", true);

        let ignored: Vec<_> = state.ignored.iter().map(Way::as_str).collect();
        assert_eq!(ignored, ["target", "a/b.log"]);
        assert_eq!(state.changes.len(), 1);
        assert!(!state.is_cut);
    }
}
