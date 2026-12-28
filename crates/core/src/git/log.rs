use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;
use ts_rs::TS;

use super::state::{ChangeKind, GitChange, MOST};
use crate::code::Way;
use crate::values::turns_direction;

/// How many commits are given at once.
pub(super) const PART: usize = 200;
/// How much of the first line of a message is given for a list, and how much of a whole message, in letters.
const LONGEST_SUBJECT: usize = 500;
const LONGEST_MESSAGE: usize = 20_000;
/// The least that finds a commit by its hash, which is as much as Git asks for.
const SHORTEST_HASH: usize = 4;

/// The hash that names a commit, whole.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CommitId(String);

impl CommitId {
    pub(crate) fn parse(text: &str) -> Option<Self> {
        // SHA-1 or SHA-256.
        let is_one = matches!(text.len(), 40 | 64)
            && (text.bytes()).all(|sign| matches!(sign, b'0'..=b'9' | b'a'..=b'f'));
        is_one.then(|| Self(text.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for CommitId {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        Self::parse(&text).ok_or_else(|| D::Error::custom("this is no hash of a commit"))
    }
}

/// A commit as a list shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Commit {
    #[ts(type = "string")]
    pub id: CommitId,
    /// What it was made on: none for the first one, and more than one for a merge.
    #[ts(type = "string[]")]
    pub parents: Vec<CommitId>,
    pub author: String,
    /// When its author made it, or nothing when it says no moment that there is.
    #[serde(with = "time::serde::rfc3339::option")]
    #[ts(type = "string | null")]
    pub authored_at: Option<OffsetDateTime>,
    /// The first line of its message.
    pub subject: String,
    pub labels: Vec<CommitLabel>,
}

/// A name that stands for a commit.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommitLabel {
    pub kind: LabelKind,
    pub name: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum LabelKind {
    /// What is checked out, when that is no branch.
    Head,
    Branch,
    /// A branch of a remote.
    Remote,
    Tag,
}

/// A part of the commits, the newest first.
#[derive(Debug, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Commits {
    pub commits: Vec<Commit>,
    /// How many to pass over for the next part, or nothing when this is the last one.
    pub next: Option<u32>,
}

/// What one commit says and did.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CommitRead {
    pub commit: Commit,
    /// All of its message.
    pub message: String,
    /// The files that it changed, against the first of its parents.
    pub changes: Vec<GitChange>,
    /// Whether it changed more than is listed.
    pub is_cut: bool,
}

/// The text of a file before something changed it and after that. There is none where the file was not there.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct FileStates {
    pub before: Option<String>,
    pub after: Option<String>,
}

/// What Git is asked to say of each commit, with a null after each.
pub(super) const FIELDS: &str = "%H%x00%P%x00%an%x00%aI%x00%D%x00%s";
const FIELD_COUNT: usize = 6;

impl Commit {
    /// Reads commits written as [`FIELDS`]. The last one of an answer that was cut is left out.
    pub(super) fn parse_all(output: &[u8]) -> Vec<Self> {
        let end = output.iter().rposition(|byte| *byte == 0).unwrap_or(0);
        let fields: Vec<_> = (output[..end].split(|byte| *byte == 0))
            .map(String::from_utf8_lossy)
            .collect();
        let (commits, _) = fields.as_chunks::<FIELD_COUNT>();
        (commits.iter())
            .filter_map(|[id, parents, author, authored_at, names, subject]| {
                Some(Self {
                    id: CommitId::parse(id)?,
                    parents: parents.split(' ').filter_map(CommitId::parse).collect(),
                    author: line(author),
                    authored_at: OffsetDateTime::parse(authored_at, &Rfc3339).ok(),
                    labels: names.split(", ").filter_map(CommitLabel::parse).collect(),
                    subject: line(subject),
                })
            })
            .collect()
    }
}

impl CommitLabel {
    /// Reads one of the names that Git writes with `--decorate=full`.
    fn parse(text: &str) -> Option<Self> {
        let text = text.strip_prefix("HEAD -> ").unwrap_or(text);
        let (kind, name) = if text == "HEAD" {
            (LabelKind::Head, text)
        } else if let Some(name) = text.strip_prefix("tag: refs/tags/") {
            (LabelKind::Tag, name)
        } else if let Some(name) = text.strip_prefix("refs/heads/") {
            (LabelKind::Branch, name)
        } else {
            (LabelKind::Remote, text.strip_prefix("refs/remotes/")?)
        };
        // It only says which branch of the remote is the usual one.
        let is_other_name = kind == LabelKind::Remote && name.ends_with("/HEAD");
        (!is_other_name).then(|| Self {
            kind,
            name: name.to_owned(),
        })
    }
}

/// Whether this can be the start of a hash.
pub(super) fn is_hash(text: &str) -> bool {
    (SHORTEST_HASH..=64).contains(&text.len()) && text.bytes().all(|sign| sign.is_ascii_hexdigit())
}

/// What somebody wrote, as one line without signs that nobody sees.
pub(super) fn line(text: &str) -> String {
    let signs = text.chars().filter(|sign| !turns_direction(*sign));
    signs
        .map(|sign| if sign.is_control() { ' ' } else { sign })
        .take(LONGEST_SUBJECT)
        .collect()
}

/// The same for a whole message, which keeps its lines.
pub(super) fn message(bytes: &[u8]) -> String {
    let text = String::from_utf8_lossy(bytes).replace("\r\n", "\n");
    let is_seen = |sign: &char| {
        !turns_direction(*sign) && (!sign.is_control() || matches!(sign, '\n' | '\t'))
    };
    let seen: String = (text.chars().filter(is_seen))
        .take(LONGEST_MESSAGE)
        .collect();
    seen.trim().to_owned()
}

/// Reads what `git diff-tree --name-status -z` says, and whether there is more than is given.
pub(super) fn changes(output: &[u8], is_cut: bool) -> (Vec<GitChange>, bool) {
    let end = output.iter().rposition(|byte| *byte == 0).unwrap_or(0);
    let parts: Vec<_> = output[..end].split(|byte| *byte == 0).collect();
    let (entries, _) = parts.as_chunks::<2>();
    let mut changes: Vec<_> = (entries.iter())
        .filter_map(|[kind, path]| {
            let kind = match *kind {
                b"A" => ChangeKind::Added,
                b"D" => ChangeKind::Removed,
                _ => ChangeKind::Modified,
            };
            // The page cannot name a file whose name is no text.
            let path = Way::parse(str::from_utf8(path).ok()?).ok()?;
            Some(GitChange { path, kind })
        })
        .collect();
    let is_cut = is_cut || changes.len() > MOST;
    changes.truncate(MOST);
    (changes, is_cut)
}

#[cfg(test)]
mod tests {
    use super::*;

    const HASH: &str = "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8";

    #[test]
    fn should_read_the_names_of_a_commit() {
        let names = "HEAD -> refs/heads/a,b, tag: refs/tags/v1, refs/remotes/origin/HEAD, \
                     refs/remotes/origin/a, HEAD, refs/stash, grafted";
        let output =
            format!("{HASH}\0\0Ada\02026-12-01T08:00:00+01:00\0{names}\0Go\u{202e} on\u{1b}\0");

        let commits = Commit::parse_all(output.as_bytes());

        assert_eq!(commits.len(), 1);
        assert_eq!(commits[0].subject, "Go on ");
        assert!(commits[0].authored_at.is_some());
        assert!(commits[0].parents.is_empty());
        let labels = (commits[0].labels.iter()).map(|label| (label.kind, label.name.as_str()));
        assert_eq!(
            labels.collect::<Vec<_>>(),
            [
                (LabelKind::Branch, "a,b"),
                (LabelKind::Tag, "v1"),
                (LabelKind::Remote, "origin/a"),
                (LabelKind::Head, "HEAD"),
            ]
        );
    }

    #[test]
    fn should_leave_out_a_commit_that_was_cut() {
        let whole = format!("{HASH}\0{HASH}\0Ada\0now\0\0One\0");

        let commits = Commit::parse_all(format!("{whole}{HASH}\0\0Ad").as_bytes());

        assert_eq!(commits.len(), 1);
        assert_eq!(commits[0].parents.len(), 1);
        assert_eq!(commits[0].authored_at, None);
        assert_eq!(Commit::parse_all(b""), []);
    }

    #[test]
    fn should_take_a_whole_hash_alone_for_a_commit() {
        assert!(CommitId::parse(HASH).is_some());
        for text in ["", "HEAD", "4f1c2ab", "--all", &HASH.to_uppercase()] {
            assert!(CommitId::parse(text).is_none(), "{text}");
        }
        assert!(is_hash("4F1c") && !is_hash("4f1") && !is_hash("4f1c^"));
    }
}
