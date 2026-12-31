//! What an app reads of the open pull request.

use std::fmt::Write;

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::code::github::{CheckState, FileOfPullRequest, GitHub, Remark, RemarkKind};
use strander_core::foundation::values::{CommitId, DiffSide};
use strander_core::records::{AppName, Records, Review, ReviewComment};

use super::opened;
use super::way;
use crate::actions::done::{Done, moment};
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

/// The most files that are named.
const MOST_FILES: usize = 300;

/// The most that is given of one file, in bytes.
const LONGEST_PATCH: usize = 200_000;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadPullRequestFile {
    /// The way of the file, as read_pull_request lists it.
    pub(in crate::actions) path: String,
}

pub(in crate::actions) async fn read(
    records: &Records,
    github: &GitHub,
    open: Option<&OpenNow>,
) -> Result<Done, Refusal> {
    let at = opened(records, open).await?;
    let pull = github.pull_request(&at.repository, at.number).await?;
    let files = (github.files(&at.repository, at.number, &pull.base, &pull.head)).await?;
    let review = records.read_review(at.clone()).await?;
    let mut says = json!({
        "repository": at.repository,
        "number": pull.number,
        "title": pull.title,
        "author": pull.author,
        "is_by_the_person": pull.is_own,
        "state": pull.state,
        "is_draft": pull.is_draft,
        "description": pull.text,
        "from": pull.from,
        "into": pull.into,
        "head": pull.head,
        // Where the two branches parted, for whoever looks at it with Git.
        "base": files.base,
        "has_merge_conflicts": pull.has_conflicts,
        "decision": pull.decision,
        "checks_not_passed": pull.checks.iter()
            .filter(|check| matches!(check.state, CheckState::Failed | CheckState::Running))
            .map(|check| json!({ "name": check.name, "state": check.state }))
            .collect::<Vec<_>>(),
        "commits": pull.commits.iter()
            .map(|commit| json!({ "id": commit.id, "subject": commit.subject }))
            .collect::<Vec<_>>(),
        "said": pull.remarks.iter().map(describe_remark).collect::<Vec<_>>(),
        "files": files.files.iter().take(MOST_FILES).map(describe_file).collect::<Vec<_>>(),
        "review_not_sent": describe_review(&review, &pull.head),
    });
    if files.is_cut || files.files.len() > MOST_FILES {
        says["more_files"] = true.into();
    }
    if pull.is_cut {
        says["note"] = "There are more checks, commits or remarks on GitHub.".into();
    }
    Ok(Done::read(says))
}

fn describe_file(file: &FileOfPullRequest) -> Value {
    let mut says = json!({ "path": file.path, "change": file.kind,
        "additions": file.additions, "deletions": file.deletions });
    if let Some(before) = &file.path_before {
        says["path_before"] = json!(before);
    }
    says
}

fn describe_remark(remark: &Remark) -> Value {
    let mut says = json!({ "by": remark.author, "at": moment(remark.at), "text": remark.text });
    if remark.kind != RemarkKind::Comment {
        says["kind"] = json!(remark.kind);
    }
    if let Some(path) = &remark.path {
        says["path"] = json!(path);
        says["line"] = json!(remark.line);
        says["is_before"] = (remark.side == DiffSide::Before).into();
        says["is_resolved"] = remark.is_resolved.into();
        says["is_outdated"] = remark.is_outdated.into();
    }
    if !remark.replies.is_empty() {
        let replies = remark.replies.iter();
        says["replies"] = replies
            .map(|reply| json!({ "by": reply.author, "text": reply.text }))
            .collect();
    }
    says
}

fn describe_review(review: &Review, head: &CommitId) -> Value {
    json!({
        "summary": review.summary,
        "comments": review.comments.iter()
            .map(|comment| describe_comment(comment, head))
            .collect::<Vec<_>>(),
    })
}

fn describe_comment(comment: &ReviewComment, head: &CommitId) -> Value {
    let spot = &comment.spot;
    let mut says = json!({ "id": comment.id, "revision": comment.revision, "path": spot.path, "line": spot.to,
        "is_before": spot.side == DiffSide::Before, "text": comment.text,
        "by": comment.author_app.as_ref().map_or("the person", AppName::as_str) });
    if spot.from < spot.to {
        says["first_line"] = spot.from.into();
    }
    if spot.commit != *head {
        says["is_on_an_older_commit"] = true.into();
    }
    says
}

pub(in crate::actions) async fn read_file(
    records: &Records,
    github: &GitHub,
    open: Option<&OpenNow>,
    takes: ReadPullRequestFile,
) -> Result<Done, Refusal> {
    let at = opened(records, open).await?;
    let path = way(&takes.path)?;
    let patch = github.patch(&at.repository, at.number, &path).await?;
    let patch = patch.ok_or_else(|| {
        Refusal::new(
            "GitHub gives no changes for this file: it is not in the pull request, it is no text, or it is too long. read_pull_request lists the files.",
        )
    })?;
    let (lines, is_cut) = numbered(&patch, LONGEST_PATCH);
    let mut says = json!({
        "path": path,
        "lines": lines,
        "note": "Each line has its number before the change, its number after it, and then its text behind a space, a - or a +.",
    });
    if is_cut {
        says["is_cut"] = true.into();
    }
    Ok(Done::read(says))
}

/// What Git says of a file with the number of each line on both sides, and whether something was left out at its end.
fn numbered(patch: &str, most: usize) -> (String, bool) {
    let mut says = String::new();
    let (mut before, mut after) = (0_u32, 0_u32);
    for line in patch.split('\n') {
        if says.len() + line.len() > most {
            return (says, true);
        }
        let number = |number: u32| number.to_string();
        let (old, new) = match line.as_bytes().first() {
            Some(b'@') => {
                (before, after) = starts(line).unwrap_or((before, after));
                writeln!(says, "{line}").ok();
                continue;
            }
            Some(b'-') => (number(before), String::new()),
            Some(b'+') => (String::new(), number(after)),
            Some(b' ') => (number(before), number(after)),
            // Git says there that a file has no line end at its end.
            _ => continue,
        };
        before += u32::from(!old.is_empty());
        after += u32::from(!new.is_empty());
        writeln!(says, "{old:>5} {new:>5} {line}").ok();
    }
    (says, false)
}

/// The first lines of a hunk, out of its head, such as `@@ -17,7 +17,6 @@`.
fn starts(head: &str) -> Option<(u32, u32)> {
    let mut parts = head.split(' ').skip(1);
    let mut start = |sign: char| {
        let part = parts.next()?.strip_prefix(sign)?;
        part.split(',').next()?.parse().ok()
    };
    Some((start('-')?, start('+')?))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_number_each_line_on_both_sides() {
        let patch = "@@ -17,3 +17,3 @@ fn pay() {\n same\n-old\n+new\n last\n@@ -40 +40,0 @@\n-gone\n\\ No newline at end of file";

        let (lines, is_cut) = numbered(patch, 1000);

        assert_eq!(
            lines,
            "@@ -17,3 +17,3 @@ fn pay() {\n   17    17  same\n   18       -old\n         18 +new\n   19    19  last\n@@ -40 +40,0 @@\n   40       -gone\n"
        );
        assert!(!is_cut);
        assert!(numbered(patch, 40).1);
    }
}
