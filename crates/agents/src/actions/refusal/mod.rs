//! Why an action did nothing.

use strander_core::code::github::GitHubError;
use strander_core::records::RecordError;

/// Why an action did nothing, in words for an AI, which reads them and tries again.
#[derive(Debug, PartialEq)]
pub(crate) struct Refusal(pub(crate) String);

impl Refusal {
    pub(crate) fn new(why: &str) -> Self {
        Self(why.to_owned())
    }

    /// The value of `field`, or why it cannot be taken.
    pub(crate) fn of<T>(field: &str, value: Result<T, impl std::fmt::Display>) -> Result<T, Self> {
        value.map_err(|why| Self(format!("`{field}` cannot be taken: {why}.")))
    }
}

impl From<RecordError> for Refusal {
    fn from(error: RecordError) -> Self {
        let advice = match &error {
            RecordError::ItemChanged
            | RecordError::ProjectChanged
            | RecordError::FolderChanged
            | RecordError::ReminderChanged
            | RecordError::PinnedNoteChanged
            | RecordError::QuestionChanged
            | RecordError::CommentChanged
            | RecordError::TicketChanged
            | RecordError::TrackerChanged
            | RecordError::SprintChanged
            | RecordError::ReviewCommentChanged => {
                " Somebody changed it meanwhile. Read it again, and make your change on what it says now."
            }
            RecordError::ClosedToAi => {
                " They can create the project themselves and open it to you, or open new projects to AI, under AI access in the menu of the gear."
            }
            RecordError::Damaged(_) | RecordError::Storage(_) => {
                log::error!("An action of an app failed: {error}");
                return Self::new("Strander could not read or write its records.");
            }
            _ => "",
        };
        Self(format!("{error}{advice}"))
    }
}

impl From<GitHubError> for Refusal {
    fn from(error: GitHubError) -> Self {
        let advice = match error {
            GitHubError::NotAllowed => " They do so in Strander, in its panel Pull requests.",
            GitHubError::TooOften | GitHubError::Unreachable | GitHubError::TooSlow => {
                " Try it again later."
            }
            _ => " The person sees the reason in Strander.",
        };
        Self(format!("{error}{advice}"))
    }
}
