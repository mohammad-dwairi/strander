//! What Strander writes to GitHub about a pull request once the person sends it: a review, or an answer to a comment.

mod answering;

use serde::Deserialize;
use serde_json::{Value, json};
use ts_rs::TS;

use super::GitHub;
use super::failure::GitHubError;
use crate::foundation::programs::Done;
use crate::foundation::values::{CommitId, DiffSide, Id};
use crate::records::{RecordError, Records, Review, ReviewAt, ReviewComment};
pub use answering::{AnswerError, answer};

/// What a review comes to.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Verdict {
    Comment,
    Approve,
    RequestChanges,
}

impl Verdict {
    fn word(self) -> &'static str {
        match self {
            Self::Comment => "COMMENT",
            Self::Approve => "APPROVE",
            Self::RequestChanges => "REQUEST_CHANGES",
        }
    }
}

/// Why a review was not sent, or not as a whole. What was not sent is still there.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum SendError {
    #[error("The review says nothing.")]
    Blank,
    #[error("The person began another review on GitHub, which takes one at a time.")]
    AnotherPending,
    #[error("GitHub lets nobody approve or refuse their own pull request.")]
    OwnPullRequest,
    #[error("A comment is about a commit or a line that the pull request has no more.")]
    PlaceGone,
    /// The answer did not arrive, so the review can be there.
    #[error("Nobody knows whether GitHub got it.")]
    Unsure,
    #[error(transparent)]
    GitHub(GitHubError),
    #[error(transparent)]
    Record(#[from] RecordError),
}

/// Sends what the person wrote of a pull request as one review of `head`, the commit that they saw, and forgets it here once
/// GitHub has it. What somebody changed meanwhile stays.
///
/// GitHub takes a review of one commit alone. Comments that were written on an older one go before, in a review of theirs.
///
/// # Errors
///
/// Fails when there is nothing to send, when GitHub refuses it, and when the records cannot be read or written.
pub async fn send(
    github: &GitHub,
    records: &Records,
    at: ReviewAt,
    head: &CommitId,
    verdict: Verdict,
) -> Result<Review, SendError> {
    let Review {
        revision,
        summary,
        comments,
    } = records.read_review(at.clone()).await?;
    let is_blank = summary.as_str().is_empty();
    if is_blank
        && (verdict == Verdict::RequestChanges || comments.is_empty())
        && verdict != Verdict::Approve
    {
        return Err(SendError::Blank);
    }
    let (now, mut older): (Vec<_>, Vec<_>) =
        (comments.into_iter()).partition(|comment| comment.spot.commit == *head);
    while let Some(first) = older.first() {
        let commit = first.spot.commit.clone();
        let (some, others) =
            (older.into_iter()).partition::<Vec<_>, _>(|comment| comment.spot.commit == commit);
        older = others;
        send_one(github, &at, &commit, Verdict::Comment, "", &some).await?;
        (records.review_sent(at.clone(), revisions(&some), None)).await?;
    }
    // All that there was to say was about older commits.
    if !(is_blank && now.is_empty() && verdict == Verdict::Comment) {
        send_one(github, &at, head, verdict, summary.as_str(), &now).await?;
    }
    Ok(records
        .review_sent(at, revisions(&now), Some(revision))
        .await?)
}

fn revisions(comments: &[ReviewComment]) -> Vec<(Id, u32)> {
    (comments.iter())
        .map(|comment| (comment.id, comment.revision))
        .collect()
}

async fn send_one(
    github: &GitHub,
    at: &ReviewAt,
    commit: &CommitId,
    verdict: Verdict,
    summary: &str,
    comments: &[ReviewComment],
) -> Result<(), SendError> {
    let review = json!({
        "commit_id": commit,
        "event": verdict.word(),
        "body": summary,
        "comments": comments.iter().map(written).collect::<Vec<_>>(),
    });
    let path = format!("repos/{}/pulls/{}/reviews", at.repository, at.number);
    let done = github.post(&path, &review).await;
    let done = done.map_err(|error| match error {
        // It was stopped on its way.
        GitHubError::TooSlow => SendError::Unsure,
        error => SendError::GitHub(error),
    })?;
    if done.is_well {
        return Ok(());
    }
    // GitHub says the reason in its answer alone, in words of its own.
    let reasons = reasons(&done.output);
    let has = |words: &str| reasons.contains(words);
    if has("one pending review") {
        return Err(SendError::AnotherPending);
    }
    if has("your own pull request") {
        return Err(SendError::OwnPullRequest);
    }
    if has("could not be resolved") || has("not part of the pull request") {
        return Err(SendError::PlaceGone);
    }
    Err(refused(done, &reasons).map_or(SendError::Unsure, SendError::GitHub))
}

/// Why something that was sent is not on GitHub, or nothing when it can be there, because only the answer was lost.
pub(super) fn refused(done: Done, reasons: &str) -> Option<GitHubError> {
    let errors = String::from_utf8_lossy(&done.errors).into_owned();
    let never_left = ["error connecting to", "dial tcp", "no such host"];
    match GitHubError::from(done) {
        GitHubError::Unreachable if !never_left.iter().any(|sign| errors.contains(sign)) => None,
        GitHubError::Refused(said) if !reasons.is_empty() => {
            Some(GitHubError::Refused(format!("{reasons}\n{said}")))
        }
        error => Some(error),
    }
}

/// A comment as GitHub takes it.
fn written(comment: &ReviewComment) -> Value {
    let spot = &comment.spot;
    let side = match spot.side {
        DiffSide::Before => "LEFT",
        DiffSide::After => "RIGHT",
    };
    let mut written = json!({
        "path": spot.path,
        "side": side,
        "line": spot.to,
        "body": comment.text,
    });
    if spot.from < spot.to {
        written["start_line"] = spot.from.into();
        written["start_side"] = side.into();
    }
    written
}

/// What GitHub says of a refusal, one reason in each line. For what has no words it names the field and what is wrong with it.
pub(super) fn reasons(answer: &[u8]) -> String {
    let answer: Value = serde_json::from_slice(answer).unwrap_or_default();
    let all = answer["errors"].as_array().into_iter().flatten();
    let all = all.filter_map(|error| {
        let words = error.as_str().or_else(|| error["message"].as_str());
        let code = || {
            Some(format!(
                "{} {}",
                error["field"].as_str()?,
                error["code"].as_str()?
            ))
        };
        words.map(str::to_owned).or_else(code)
    });
    all.collect::<Vec<_>>().join("\n")
}
