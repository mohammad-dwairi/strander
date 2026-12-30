use serde_json::json;

use super::{reasons, refused};
use crate::code::github::GitHub;
use crate::code::github::failure::GitHubError;
use crate::foundation::values::GitHubRepository;
use crate::records::CommentText;

/// Why an answer is not on GitHub.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum AnswerError {
    #[error("The comment is not on GitHub any more.")]
    Gone,
    #[error("The person began a review on GitHub, which holds their answers back.")]
    ReviewPending,
    /// The reply of GitHub did not arrive, so the answer can be there.
    #[error("Nobody knows whether GitHub got it.")]
    Unsure,
    #[error(transparent)]
    GitHub(GitHubError),
}

/// Answers `comment`, the first one of those below some lines of a pull request, because the person pressed the button for it.
///
/// # Errors
///
/// Fails when the comment is gone and when GitHub refuses the answer.
pub async fn answer(
    github: &GitHub,
    repository: &GitHubRepository,
    number: u32,
    comment: u64,
    text: &CommentText,
) -> Result<(), AnswerError> {
    let path = format!("repos/{repository}/pulls/{number}/comments/{comment}/replies");
    let done = github.post(&path, &json!({ "body": text })).await;
    let done = done.map_err(|error| match error {
        // It was stopped on its way.
        GitHubError::TooSlow => AnswerError::Unsure,
        error => AnswerError::GitHub(error),
    })?;
    if done.is_well {
        return Ok(());
    }
    let reasons = reasons(&done.output);
    if reasons.contains("one pending review") {
        return Err(AnswerError::ReviewPending);
    }
    Err(match refused(done, &reasons) {
        None => AnswerError::Unsure,
        Some(GitHubError::NotShown) => AnswerError::Gone,
        Some(error) => AnswerError::GitHub(error),
    })
}
