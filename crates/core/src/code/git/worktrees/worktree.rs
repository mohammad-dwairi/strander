use std::fs;
use std::hash::{DefaultHasher, Hasher};
use std::path::{Path, PathBuf};

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use ts_rs::TS;

use crate::code::git::commits::Commit;
use crate::foundation::values::CommitId;

/// The most worktrees that are listed.
const MOST: usize = 200;

/// The longest file that only says where another folder is, in bytes.
const LONGEST_POINTER: u64 = 8 * 1024;

/// Names a worktree of a repository by where it is, without saying it. Nobody keeps it past the end of the app.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct WorktreeId(String);

impl WorktreeId {
    fn of(folder: &str) -> Self {
        let mut hasher = DefaultHasher::new();
        hasher.write(folder.as_bytes());
        Self(format!("{:016x}", hasher.finish()))
    }
}

impl<'de> Deserialize<'de> for WorktreeId {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        if text.len() != 16 || !text.bytes().all(|sign| sign.is_ascii_hexdigit()) {
            return Err(D::Error::custom("this names no worktree"));
        }
        Ok(Self(text))
    }
}

/// A folder in which a branch or a commit of a repository is checked out, as the repository tells of it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Worktree {
    #[ts(type = "string")]
    pub id: WorktreeId,
    /// Its whole path.
    pub folder: String,
    /// Nothing when a commit is checked out and no branch.
    pub branch: Option<String>,
    /// The last commit in it, or nothing before the first one.
    pub commit: Option<Commit>,
    /// Whether it is the folder that the person linked.
    pub is_linked: bool,
    /// Whether Git was told to keep it.
    pub is_locked: bool,
    /// Whether Git does not find its folder any more.
    pub is_gone: bool,
    #[serde(skip)]
    pub(super) head: Option<CommitId>,
}

impl Worktree {
    /// Reads what `git worktree list --porcelain -z` says. `linked` is the folder that the person linked.
    pub(super) fn parse_all(output: &[u8], linked: &Path) -> Vec<Self> {
        let lines: Vec<_> = output.split(|byte| *byte == 0).collect();
        // An empty line ends each of them.
        (lines.split(|line| line.is_empty()))
            .filter_map(|lines| Self::parse(lines, linked))
            .take(MOST)
            .collect()
    }

    /// Reads one, unless it is bare, which has no files, or its path is no text, which the page could not show.
    fn parse(lines: &[&[u8]], linked: &Path) -> Option<Self> {
        let (first, rest) = lines.split_first()?;
        let folder = str::from_utf8(first).ok()?.strip_prefix("worktree ")?;
        let mut worktree = Self {
            id: WorktreeId::of(folder),
            folder: folder.to_owned(),
            branch: None,
            commit: None,
            is_linked: Path::new(folder) == linked,
            is_locked: false,
            is_gone: false,
            head: None,
        };
        for line in rest {
            let line = String::from_utf8_lossy(line);
            match line.split_once(' ').unwrap_or((&line, "")) {
                // Before the first commit it is a hash of zeros.
                ("HEAD", hash) if hash.bytes().any(|sign| sign != b'0') => {
                    worktree.head = CommitId::parse(hash);
                }
                ("branch", name) => {
                    let name = name.strip_prefix("refs/heads/").unwrap_or(name);
                    worktree.branch = Some(name.to_owned());
                }
                ("locked", _) => worktree.is_locked = true,
                ("prunable", _) => worktree.is_gone = true,
                ("bare", _) => return None,
                _ => {}
            }
        }
        Some(worktree)
    }
}

/// The folder at `path`, when it is a worktree of the repository whose own folder is `common`. A repository can name any
/// folder as one of its worktrees, so both have to name each other.
pub(super) fn belonging(path: &Path, common: &Path) -> Option<PathBuf> {
    let folder = path.canonicalize().ok()?;
    let common = common.canonicalize().ok()?;
    let own = folder.join(".git");
    let kind = own.symlink_metadata().ok()?.file_type();
    if kind.is_dir() {
        return (own.canonicalize().ok()? == common).then_some(folder);
    }
    if !kind.is_file() {
        return None;
    }
    let git = pointer(&own, "gitdir: ")?;
    // The main one of a repository that is part of another one.
    let is_main = git == common;
    let is_named = git.parent() == Some(&common.join("worktrees"))
        && pointer(&git.join("gitdir"), "").is_some_and(|back| back == own);
    (is_main || is_named).then_some(folder)
}

/// Where a file leads that has nothing but a path after `start`.
fn pointer(file: &Path, start: &str) -> Option<PathBuf> {
    let about = file.symlink_metadata().ok()?;
    if !about.is_file() || about.len() > LONGEST_POINTER {
        return None;
    }
    let text = fs::read_to_string(file).ok()?;
    let path = text.strip_prefix(start)?.trim_end_matches(['\n', '\r']);
    file.parent()?.join(path).canonicalize().ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_read_each_worktree_that_has_files() {
        let hash = "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8";
        let output = format!(
            "worktree /code/shop\0HEAD {hash}\0branch refs/heads/a/b\0\0\
             worktree /code/bare\0bare\0\0\
             worktree /tmp/of an agent\0HEAD {hash}\0detached\0locked at\nwork\0prunable gone\0\0\
             worktree /code/new\0HEAD {}\0branch refs/heads/new\0\0",
            "0".repeat(40)
        );

        let all = Worktree::parse_all(output.as_bytes(), Path::new("/code/shop"));

        let folders: Vec<_> = all.iter().map(|one| one.folder.as_str()).collect();
        assert_eq!(folders, ["/code/shop", "/tmp/of an agent", "/code/new"]);
        assert_eq!(all[0].branch.as_deref(), Some("a/b"));
        assert!(all[0].is_linked && !all[0].is_locked && !all[0].is_gone);
        assert!(all[1].is_locked && all[1].is_gone && !all[1].is_linked);
        assert!(all[1].branch.is_none() && all[1].head.is_some());
        assert_eq!(all[2].head, None);
    }
}
