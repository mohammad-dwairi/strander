//! The pull request that the person has open, and what an app drafts for their review of it. Only the person sends one. The
//! links of tickets to pull requests are here too, for which nothing is asked of GitHub.

use std::fmt::Write;

use serde_json::{Value, json};
use strander_core::code::Way;
use strander_core::git::CommitId;
use strander_core::github::{
    self, CheckState, FileOfPullRequest, GitHub, GitHubError, GitHubRepository, PullRequestState,
    Remark, RemarkKind,
};
use strander_core::records::{
    ActivityOfPlace, AppName, CommentText, DiffSide, LinkedPullRequest, MOST_REVIEW_COMMENTS,
    Records, Review, ReviewAt, ReviewComment, ReviewSpot, Ticket,
};
use strander_core::values::Id;

use super::arguments::{
    ChangeReviewComment, CommentOnPullRequest, LineComment, PullRequestOfTicket,
    ReadPullRequestFile,
};
use super::reading::moment;
use super::{Done, Refusal, WorkPlace, find_place, place, text};
use crate::access::is_of;
use crate::open::OpenNow;

/// The most files that are named.
const MOST_FILES: usize = 300;
/// The most that is given of one file, in bytes.
const LONGEST_PATCH: usize = 200_000;
/// The most comments of one call.
const MOST_AT_ONCE: usize = 20;

/// The review of the pull request on screen, in a repository that the person turned this on for.
async fn opened(records: &Records, open: Option<&OpenNow>) -> Result<ReviewAt, Refusal> {
    let nothing = || {
        Refusal::new(
            "The person has no pull request open in Strander. Ask them to open the one that they mean.",
        )
    };
    let open = open.ok_or_else(nothing)?;
    let (Some(project), Some(pull)) = (open.project_id, &open.pull_request) else {
        return Err(nothing());
    };
    let codebases = records.list_codebases(open.workspace_id, project).await?;
    let codebase = (codebases.iter().find(|one| one.id == pull.codebase_id)).ok_or_else(nothing)?;
    Ok(ReviewAt {
        workspace: open.workspace_id,
        project,
        codebase: codebase.id,
        repository: github::allowed(codebase).await?,
        number: pull.number,
    })
}

pub(super) async fn read(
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

pub(super) async fn read_file(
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

pub(super) async fn comment(
    records: &Records,
    github: &GitHub,
    open: Option<&OpenNow>,
    takes: CommentOnPullRequest,
) -> Result<Done, Refusal> {
    let at = opened(records, open).await?;
    if takes.comments.is_empty() || takes.comments.len() > MOST_AT_ONCE {
        return Err(Refusal(format!("Give 1 to {MOST_AT_ONCE} comments.")));
    }
    let head: CommitId = serde_json::from_value(json!(takes.head))
        .map_err(|_| Refusal::new("`head` is no whole hash of a commit."))?;
    let pull = github.pull_request(&at.repository, at.number).await?;
    if pull.state != PullRequestState::Open {
        return Err(Refusal::new("This pull request is not open any more."));
    }
    if pull.head != head {
        return Err(Refusal::new(
            "The pull request got other commits meanwhile. Read it again, and name the lines that it has now.",
        ));
    }
    let files = (github.files(&at.repository, at.number, &pull.base, &head)).await?;
    // Everything is checked first, because one that GitHub does not take would keep the whole review from being sent.
    let comments = takes.comments.iter();
    let comments = comments
        .map(|one| checked(one, &head, &files.files))
        .collect::<Result<Vec<_>, _>>()?;
    let there = records.read_review(at.clone()).await?.comments.len();
    if there + comments.len() > MOST_REVIEW_COMMENTS {
        return Err(Refusal(format!(
            "The review has {there} comments, and {MOST_REVIEW_COMMENTS} is the most."
        )));
    }
    let mut ids = Vec::new();
    for (spot, text) in comments {
        let id = Id::new();
        (records.add_review_comment(at.clone(), id, spot, text)).await?;
        ids.push(id);
    }
    Ok(Done::at(
        json!({ "drafted": ids, "note": "The person sees them in Strander. Nothing was sent to GitHub." }),
        place_of(&at),
    ))
}

/// A comment that GitHub will take: on lines of one hunk of a file.
fn checked(
    comment: &LineComment,
    head: &CommitId,
    files: &[FileOfPullRequest],
) -> Result<(ReviewSpot, CommentText), Refusal> {
    let LineComment {
        path,
        line,
        first_line,
        is_before,
        ..
    } = comment;
    let path = way(path)?;
    let file = files.iter().find(|file| file.path == path).ok_or_else(|| {
        Refusal(format!(
            "The pull request does not change {}.",
            path.as_str()
        ))
    })?;
    let (from, to) = (first_line.unwrap_or(*line), *line);
    let is_before = is_before.unwrap_or(false);
    let is_in_a_hunk = file.hunks.iter().any(|hunk| {
        let (start, count) = match is_before {
            true => (hunk.before, hunk.before_count),
            false => (hunk.after, hunk.after_count),
        };
        (start..start.saturating_add(count)).contains(&from)
            && (from..start.saturating_add(count)).contains(&to)
    });
    if !is_in_a_hunk {
        return Err(Refusal(format!(
            "Line {to} of {} cannot be commented on. GitHub takes the lines that read_pull_request_file gives alone, and several only when they stand in one piece of it.",
            path.as_str()
        )));
    }
    let said = Refusal::of(
        "text",
        CommentText::try_from(text("text", Some(&comment.text))?),
    )?;
    let side = match is_before {
        true => DiffSide::Before,
        false => DiffSide::After,
    };
    Ok((
        ReviewSpot {
            commit: head.clone(),
            path,
            side,
            from,
            to,
        },
        said,
    ))
}

pub(super) async fn change_comment(
    records: &Records,
    open: Option<&OpenNow>,
    app: &AppName,
    takes: ChangeReviewComment,
) -> Result<Done, Refusal> {
    let at = opened(records, open).await?;
    let id = place::id("comment", &takes.comment)?;
    let review = records.read_review(at.clone()).await?;
    let known = (review.comments.iter().find(|one| one.id == id)).ok_or_else(|| {
        Refusal::new("The review has no such comment any more. read_pull_request has them.")
    })?;
    if (known.author_app.as_ref()).is_none_or(|author| !is_of(author, app)) {
        return Err(Refusal::new(
            "This comment is not yours. Tell the person what you would change.",
        ));
    }
    let said = text("text", Some(&takes.text))?;
    let said = Refusal::of("text", CommentText::try_from(said))?;
    (records.change_review_comment(at.clone(), id, takes.revision, said)).await?;
    Ok(Done::at(
        json!({ "id": id, "revision": takes.revision + 1 }),
        place_of(&at),
    ))
}

fn way(path: &str) -> Result<Way, Refusal> {
    serde_json::from_value(json!(path)).map_err(|_| Refusal::new("`path` is no way of a file."))
}

fn place_of(at: &ReviewAt) -> WorkPlace {
    WorkPlace {
        workspace_id: at.workspace,
        project_id: Some(at.project),
        place: ActivityOfPlace::PullRequest {
            codebase_id: at.codebase,
            number: at.number,
            title: format!("{} #{}", at.repository, at.number),
        },
    }
}

/// Links a ticket to a pull request of a codebase of its project, in a repository that the person turned this on for.
pub(super) async fn link(
    records: &Records,
    open: Option<&OpenNow>,
    takes: PullRequestOfTicket,
) -> Result<Done, Refusal> {
    let (at, ticket) = place::ticket(records, open, &takes.ticket).await?;
    // GitHub counts no further, and refuses a whole question with a higher one in it.
    if !(1..=i32::MAX.unsigned_abs()).contains(&takes.number) {
        return Err(Refusal::new("There is no pull request with this number."));
    }
    let mut allowed = Vec::new();
    for codebase in records
        .list_codebases(at.workspace_id, at.project_id)
        .await?
    {
        match github::allowed(&codebase).await {
            Ok(repository) => allowed.push((codebase.id, repository)),
            Err(GitHubError::NotAllowed) => {}
            Err(error) => return Err(error.into()),
        }
    }
    if allowed.is_empty() {
        return Err(GitHubError::NotAllowed.into());
    }
    let repositories = allowed.iter().map(|(_, repository)| repository);
    let repository = the_one(repositories, takes.repository.as_deref())?;
    let (codebase, _) =
        (allowed.iter().find(|(_, one)| *one == repository)).ok_or(GitHubError::NotAllowed)?;

    let found = records.read_ticket(at, ticket).await?;
    // Two codebases can lead to the same repository, and one link to it says it all.
    let is_linked = (found.summary.pull_requests.iter())
        .any(|link| link.number == takes.number && link.repository == repository);
    if is_linked {
        return linked(records, &found).await;
    }
    let to = ReviewAt {
        workspace: at.workspace_id,
        project: at.project_id,
        codebase: *codebase,
        repository,
        number: takes.number,
    };
    let ticket = records.link_pull_request(at, ticket, Id::new(), to).await?;
    linked(records, &ticket).await
}

/// Takes such a link away, also once the person turned this off or the codebase leads to another repository.
pub(super) async fn unlink(
    records: &Records,
    open: Option<&OpenNow>,
    takes: PullRequestOfTicket,
) -> Result<Done, Refusal> {
    let (at, ticket) = place::ticket(records, open, &takes.ticket).await?;
    let mut found = records.read_ticket(at, ticket).await?;
    let links: Vec<LinkedPullRequest> = (found.summary.pull_requests.iter())
        .filter(|link| link.number == takes.number)
        .cloned()
        .collect();
    if links.is_empty() {
        return Err(Refusal::new(
            "The ticket is not linked to a pull request with this number. read_ticket has its links.",
        ));
    }
    let repositories = links.iter().map(|link| &link.repository);
    let repository = the_one(repositories, takes.repository.as_deref())?;
    for link in links.iter().filter(|link| link.repository == repository) {
        found = records.unlink_pull_request(at, ticket, link.id).await?;
    }
    linked(records, &found).await
}

/// The repository that an app named, or the only one there is.
fn the_one<'a>(
    all: impl Iterator<Item = &'a GitHubRepository>,
    named: Option<&str>,
) -> Result<GitHubRepository, Refusal> {
    let mut all: Vec<_> = all.collect();
    // Which codebase comes first decides nothing here.
    all.sort_by_key(ToString::to_string);
    all.dedup();
    let one = match named {
        // GitHub does not tell capitals apart.
        Some(named) => (all.iter()).find(|one| one.to_string().eq_ignore_ascii_case(named.trim())),
        None => all.first().filter(|_| all.len() == 1),
    };
    if let Some(one) = one {
        return Ok((*one).clone());
    }
    let all: Vec<_> = all.iter().map(ToString::to_string).collect();
    Err(Refusal(format!(
        "Name one of these as `repository`: {}. Strander reaches no other here.",
        all.join(", ")
    )))
}

/// What the ticket is linked to after a change of it.
async fn linked(records: &Records, ticket: &Ticket) -> Result<Done, Refusal> {
    let links = describe_links(&ticket.summary.pull_requests);
    let about = find_place(records, None, &ticket.summary.id.to_string()).await?;
    Ok(Done::at(json!({ "pull_requests": links }), about))
}

/// The pull requests that a ticket is linked to, for an app.
pub(super) fn describe_links(links: &[LinkedPullRequest]) -> Value {
    (links.iter())
        .map(|link| json!({ "repository": link.repository, "number": link.number }))
        .collect()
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
