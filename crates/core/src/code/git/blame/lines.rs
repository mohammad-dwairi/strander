use std::collections::HashMap;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::code::git::commits::line;
use crate::foundation::values::CommitId;

/// Which commit wrote each line of a file, as one commit has the file.
#[derive(Debug, Default, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Blame {
    pub commits: Vec<BlamedCommit>,
    /// The lines that came with one commit and stand together, the first ones first.
    pub parts: Vec<BlamedLines>,
}

/// A commit as it is named beside the lines that it wrote.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct BlamedCommit {
    #[ts(type = "string")]
    pub id: CommitId,
    pub author: String,
    /// When its author made it, or nothing when it says no moment that there is.
    #[serde(with = "time::serde::rfc3339::option")]
    #[ts(type = "string | null")]
    pub authored_at: Option<OffsetDateTime>,
    /// The first line of its message.
    pub subject: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct BlamedLines {
    /// The place of the commit among the commits.
    pub commit: u32,
    /// The number of the first line, from 1, and how many there are.
    pub from: u32,
    pub count: u32,
}

impl Blame {
    /// Reads what `git blame --incremental` says: for each part a line with the hash and the numbers, then what is known of
    /// the commit when it is named for the first time, and the name of the file at the end.
    pub(super) fn parse(output: &[u8]) -> Self {
        let mut blame = Self::default();
        let mut places = HashMap::new();
        let mut is_start = true;
        for text in output.split(|byte| *byte == b'\n') {
            let text = String::from_utf8_lossy(text);
            if is_start {
                let Some((id, [_, from, count])) = part(&text) else {
                    break;
                };
                let next = blame.commits.len();
                let at = *places.entry(id.as_str().to_owned()).or_insert(next);
                if at == next {
                    blame.commits.push(BlamedCommit {
                        id,
                        author: String::new(),
                        authored_at: None,
                        subject: String::new(),
                    });
                }
                blame.parts.push(BlamedLines {
                    commit: u32::try_from(at).unwrap_or(u32::MAX),
                    from,
                    count,
                });
                is_start = false;
                continue;
            }
            let (name, value) = text.split_once(' ').unwrap_or((&text, ""));
            let named = (blame.parts.last()).map(|part| part.commit as usize);
            let Some(commit) = named.and_then(|at| blame.commits.get_mut(at)) else {
                break;
            };
            match name {
                "author" => commit.author = line(value),
                "author-time" => {
                    commit.authored_at = (value.parse().ok())
                        .and_then(|seconds| OffsetDateTime::from_unix_timestamp(seconds).ok());
                }
                "summary" => commit.subject = line(value),
                "filename" => is_start = true,
                _ => {}
            }
        }
        blame.parts.sort_unstable_by_key(|part| part.from);
        blame
    }
}

/// The hash and the numbers at the start of a part: the line in that commit, the line now, and how many there are.
fn part(text: &str) -> Option<(CommitId, [u32; 3])> {
    let (id, numbers) = text.split_once(' ')?;
    let numbers: Option<Vec<u32>> = numbers.split(' ').map(|one| one.parse().ok()).collect();
    Some((CommitId::parse(id)?, numbers?.try_into().ok()?))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_read_each_part_with_its_commit_whatever_its_message_says() {
        let (one, two) = ("a".repeat(40), "b".repeat(40));
        let output = format!(
            "{one} 1 3 2\nauthor Ada\u{202e}\nauthor-mail <a@b>\nauthor-time 1767225600\n\
             author-tz +0100\nsummary filename {two} 1 1 1\nfilename a b.rs\n\
             {two} 1 1 2\nauthor \nauthor-time never\nsummary \nboundary\nfilename a b.rs\n\
             {one} 9 5 1\nfilename old.rs\n"
        );

        let blame = Blame::parse(output.as_bytes());

        let parts = (blame.parts.iter()).map(|part| (part.commit, part.from, part.count));
        assert_eq!(parts.collect::<Vec<_>>(), [(1, 1, 2), (0, 3, 2), (0, 5, 1)]);
        assert_eq!(blame.commits.len(), 2);
        assert_eq!(blame.commits[0].author, "Ada");
        assert_eq!(
            blame.commits[0].subject,
            format!("filename {two} 1 1 1"),
            "a message is no end of a part"
        );
        let moment = blame.commits[0].authored_at.map(|at| at.unix_timestamp());
        assert_eq!(moment, Some(1_767_225_600));
        assert_eq!(blame.commits[1].authored_at, None);
        assert_eq!(Blame::parse(b""), Blame::default());
    }
}
