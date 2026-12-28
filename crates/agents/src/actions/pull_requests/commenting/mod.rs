//! The comments that an app drafts for the review of the person.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::json;
use strander_core::code::github::{FileOfPullRequest, GitHub, PullRequestState};
use strander_core::foundation::values::{CommitId, Id};
use strander_core::records::{
    AppName, CommentText, DiffSide, MOST_REVIEW_COMMENTS, Records, ReviewSpot,
};

use super::{opened, place_of};
use crate::access::is_of;
use crate::actions::done::Done;
use crate::actions::given::text;
use crate::actions::places;
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

/// The most comments of one call.
const MOST_AT_ONCE: usize = 20;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CommentOnPullRequest {
    /// The `head` of read_pull_request, so that the lines are those that you read.
    pub(in crate::actions) head: String,
    /// The comments, at most 20 at once.
    pub(in crate::actions) comments: Vec<LineComment>,
}

/// A comment on a line, or on some lines that follow each other.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct LineComment {
    /// The way of the file.
    path: String,
    /// The number of the line, and of the last one when it is about several. It has to be in what read_pull_request_file gave.
    line: u32,
    /// The number of the first line, when it is about several.
    #[serde(default)]
    first_line: Option<u32>,
    /// Whether the numbers are those before the change, for a line that was taken out. Leave it out for those after it.
    #[serde(default)]
    is_before: Option<bool>,
    /// The comment, as Markdown.
    text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeReviewComment {
    /// The id of the comment, which read_pull_request gives.
    pub(in crate::actions) comment: String,
    /// The revision of the comment that you read last.
    pub(in crate::actions) revision: u32,
    /// The whole new comment, as Markdown.
    pub(in crate::actions) text: String,
}

pub(in crate::actions) async fn comment(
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
    let path = super::way(path)?;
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

pub(in crate::actions) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    app: &AppName,
    takes: ChangeReviewComment,
) -> Result<Done, Refusal> {
    let at = opened(records, open).await?;
    let id = places::id("comment", &takes.comment)?;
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
