//! The error a command returns to the page.

use std::fmt::Display;
use std::io;

use serde::Serialize;
use serde_json::{Value, json};
use strander_agents::AccessError;
use strander_core::code::files::CodeError;
use strander_core::code::git::GitError;
use strander_core::code::github::{AnswerError, CreateError, GitHubError, SendError};
use strander_core::foundation::local_files::LocalError;
use strander_core::records::RecordError;
use strander_core::terminals::TerminalError;
use ts_rs::TS;
use uuid::Uuid;

use crate::updates::UpdateError;

/// The longest message an input error repeats, in characters. A refused value can be large, and the message is
/// only for the log and a fallback.
const INPUT_MESSAGE_LIMIT: usize = 300;

/// Who has to act on an error.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ErrorKind {
    /// The page sent something invalid.
    Input,
    /// The person can act on it.
    User,
    /// A fault in the app.
    Internal,
}

/// An error as the page receives it: a kind, a stable code the page switches on, a message for the log and a
/// fallback, and details for the codes that carry data.
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct CommandError {
    kind: ErrorKind,
    code: &'static str,
    message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    details: Option<Value>,
}

impl CommandError {
    /// Arguments the command refuses.
    pub fn input(reason: impl Display) -> Self {
        let message: String = reason
            .to_string()
            .chars()
            .take(INPUT_MESSAGE_LIMIT)
            .collect();
        Self::new(ErrorKind::Input, "arguments.invalid", message, None)
    }

    /// A refusal the person can act on.
    pub fn user(code: &'static str, message: impl Into<String>) -> Self {
        Self::new(ErrorKind::User, code, message.into(), None)
    }

    /// A fault in the app. The cause is logged under a new random id, and only the id reaches the page.
    pub fn internal(cause: impl Display) -> Self {
        let id = Uuid::new_v4();
        log::error!("Internal error {id}: {cause}");
        Self::new(
            ErrorKind::Internal,
            "app.internal",
            "Something went wrong in Strander.".into(),
            Some(json!({ "id": id })),
        )
    }

    pub(super) fn new(
        kind: ErrorKind,
        code: &'static str,
        message: String,
        details: Option<Value>,
    ) -> Self {
        Self {
            kind,
            code,
            message,
            details,
        }
    }
}

/// What a command answers that gave something to another app: a refusal with `code` when none took it.
pub(super) fn taken(
    is_taken: io::Result<bool>,
    code: &'static str,
    message: &str,
) -> Result<(), CommandError> {
    match is_taken {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::user(code, message)),
        Err(error) => Err(CommandError::internal(error)),
    }
}

impl From<AccessError> for CommandError {
    fn from(error: AccessError) -> Self {
        let code = match &error {
            AccessError::File(LocalError::Io(_)) => return Self::internal(error),
            AccessError::File(_) => "agents.damaged",
            AccessError::NoDoor(_) => "agents.no-door",
        };
        log::warn!("AI access stays as it was: {error}");
        Self::user(code, error.to_string())
    }
}

impl From<RecordError> for CommandError {
    fn from(error: RecordError) -> Self {
        let code = match error {
            RecordError::WorkspaceNotFound => "workspace.not-found",
            RecordError::PersonalStays => "workspace.personal",
            RecordError::WorkspaceChanged => "workspace.changed",
            RecordError::TooManyWorkspaces => "workspace.too-many",
            RecordError::ProjectNotFound => "project.not-found",
            RecordError::ProjectChanged => "project.changed",
            RecordError::TooManyProjects => "project.too-many",
            RecordError::ClosedToAi => "project.closed-to-ai",
            RecordError::OnlyPersonInstructs => "project.only-person",
            RecordError::ItemNotFound => "item.not-found",
            RecordError::ItemChanged => "item.changed",
            RecordError::NoDocument => "item.no-document",
            RecordError::VersionNotFound => "item.no-version",
            RecordError::ItemOfOtherKind => "item.other-kind",
            RecordError::ItemElsewhere => "item.elsewhere",
            RecordError::TourWithoutProject => "item.tour-without-project",
            RecordError::AlreadyThere => "item.already-there",
            RecordError::LinkToItself => "item.link-to-itself",
            RecordError::TooManyItems => "item.too-many",
            RecordError::ScratchInFolder => "item.no-folder",
            RecordError::FolderNotFound => "folder.not-found",
            RecordError::FolderChanged => "folder.changed",
            RecordError::FolderNameTaken => "folder.name-taken",
            RecordError::FolderInItself => "folder.in-itself",
            RecordError::TooManyFolders => "folder.too-many",
            RecordError::ReminderNotFound => "reminder.not-found",
            RecordError::ReminderChanged => "reminder.changed",
            RecordError::TooManyReminders => "reminder.too-many",
            RecordError::PinnedNoteNotFound => "pinned-note.not-found",
            RecordError::PinnedNoteChanged => "pinned-note.changed",
            RecordError::TooManyPins => "pin.too-many",
            RecordError::TooManyPinnedNotes => "pinned-note.too-many",
            RecordError::QuestionNotFound => "question.not-found",
            RecordError::QuestionChanged => "question.changed",
            RecordError::QuestionDecided => "question.decided",
            RecordError::OnlyPersonDecides => "question.only-person",
            RecordError::TooManyQuestions => "question.too-many",
            RecordError::CodebaseNotFound => "codebase.not-found",
            RecordError::CodebaseLinked => "codebase.linked-already",
            RecordError::CodebaseTooWide => "codebase.too-wide",
            RecordError::NoCodebase => "codebase.no-folder",
            RecordError::TooManyCodebases => "codebase.too-many",
            RecordError::LinkedFolderNotFound => "linked-folder.not-found",
            RecordError::TooManyLinkedFolders => "linked-folder.too-many",
            RecordError::ReviewChanged => "review.changed",
            RecordError::ReviewCommentNotFound => "review.comment-not-found",
            RecordError::ReviewCommentChanged => "review.comment-changed",
            RecordError::TooManyReviewComments => "review.too-many-comments",
            RecordError::TrackerNotFound => "tracker.not-found",
            RecordError::TrackerChanged => "tracker.changed",
            RecordError::TrackerKeyTaken => "tracker.key-taken",
            RecordError::TooManyTrackers => "tracker.too-many",
            RecordError::ColumnNotFound => "column.not-found",
            RecordError::SprintNotFound => "sprint.not-found",
            RecordError::SprintChanged => "sprint.changed",
            RecordError::SprintStarted => "sprint.started",
            RecordError::SprintRunning => "sprint.another-runs",
            RecordError::SprintNotRunning => "sprint.not-running",
            RecordError::SprintFinished => "sprint.finished",
            RecordError::TooManySprints => "sprint.too-many",
            RecordError::TicketNotFound => "ticket.not-found",
            RecordError::TicketChanged => "ticket.changed",
            RecordError::TicketDoesNotFit => "ticket.does-not-fit",
            RecordError::TooManyTickets => "ticket.too-many",
            RecordError::CriterionNotFound => "criterion.not-found",
            RecordError::TooManyCriteria => "criterion.too-many",
            RecordError::CommentClosed => "comment.closed",
            RecordError::TooManyDocumentComments => "comment.too-many-in-document",
            RecordError::CommentNotFound => "comment.not-found",
            RecordError::CommentChanged => "comment.changed",
            RecordError::TooManyComments => "comment.too-many",
            RecordError::PageUnreadable => "page.unreadable",
            RecordError::PageTooLarge => "page.too-large",
            RecordError::PageNoText => "page.no-text",
            RecordError::AttachmentNotFound => "attachment.not-found",
            RecordError::AttachmentUnreadable => "attachment.unreadable",
            RecordError::AttachmentTooLarge => "attachment.too-large",
            RecordError::TooManyAttachments => "attachment.too-many",
            RecordError::AttachmentMissing => "attachment.missing",
            RecordError::AttachmentNotSaved => "attachment.not-saved",
            RecordError::ChangeNotFound => "change.not-found",
            RecordError::ChangeUndone => "change.undone",
            RecordError::ChangedSince => "change.changed-since",
            RecordError::ChangeStays => "change.stays",
            RecordError::AttachmentNotOpened => "attachment.not-opened",
            RecordError::NewerVersion => "records.newer-version",
            RecordError::Damaged(place) => {
                log::error!("The records cannot be read: {place}");
                return Self::user("records.damaged", "The file of the records is damaged.");
            }
            RecordError::Storage(_) => return Self::internal(error),
        };
        Self::user(code, error.to_string())
    }
}

impl From<CodeError> for CommandError {
    fn from(error: CodeError) -> Self {
        let code = match error {
            CodeError::CodebaseMissing => "codebase.folder-missing",
            CodeError::NotFound => "code.not-found",
            CodeError::Outside => "code.outside",
            CodeError::NoText => "code.no-text",
            CodeError::NoImage => "code.no-image",
            CodeError::TooLarge => "code.too-large",
            CodeError::ReadOnly => "code.read-only",
            CodeError::NotAllowed => "code.not-allowed",
            CodeError::Exists => "code.exists",
            CodeError::BadName => "code.bad-name",
            CodeError::InItself => "code.in-itself",
            CodeError::HasGit => "code.has-git",
            CodeError::Changed => "code.changed",
            CodeError::System(_) => return Self::internal(error),
        };
        Self::user(code, error.to_string())
    }
}

impl From<GitError> for CommandError {
    fn from(error: GitError) -> Self {
        let message = error.to_string();
        let code = match error {
            GitError::Missing => "git.missing",
            GitError::NoRepository => "git.no-repository",
            GitError::OtherFolder => "git.other-folder",
            GitError::HalfDone => "git.half-done",
            GitError::NoIdentity => "git.no-identity",
            GitError::Nothing => "git.nothing",
            GitError::NoBranch => "git.no-branch",
            GitError::NoWorktree => "git.no-worktree",
            GitError::WorktreesNotAllowed => "git.worktrees-not-allowed",
            GitError::NoCommit => "git.no-commit",
            GitError::NoBranchName => "git.no-branch-name",
            GitError::BranchTaken => "git.branch-taken",
            GitError::WouldOverwrite => "git.would-overwrite",
            GitError::NoRemote => "git.no-remote",
            GitError::NoUpstream => "git.no-upstream",
            GitError::Unreachable => "git.unreachable",
            GitError::NotAllowed => "git.not-allowed",
            GitError::Behind => "git.behind",
            GitError::Diverged => "git.diverged",
            GitError::TooSlow => "git.too-slow",
            // For the person alone: they can have anything in them, so they never get into the log.
            GitError::Conflict { files, said } => {
                let details = Some(json!({ "files": files, "said": said }));
                return Self::new(ErrorKind::User, "git.conflict", message, details);
            }
            GitError::Refused(said) => {
                let details = Some(json!({ "said": said }));
                return Self::new(ErrorKind::User, "git.refused", message, details);
            }
            GitError::Code(error) => return error.into(),
            GitError::System(_) => return Self::internal(message),
        };
        Self::user(code, message)
    }
}

impl From<GitHubError> for CommandError {
    fn from(error: GitHubError) -> Self {
        let message = error.to_string();
        let code = match error {
            GitHubError::NoGh => "github.no-gh",
            GitHubError::NotSignedIn => "github.not-signed-in",
            GitHubError::NoScope => "github.no-scope",
            GitHubError::SingleSignOn => "github.single-sign-on",
            GitHubError::NotShown => "github.not-shown",
            GitHubError::NoPullRequest => "github.no-pull-request",
            GitHubError::NoImage => "github.no-image",
            GitHubError::Unreachable => "github.unreachable",
            GitHubError::TooOften => "github.too-often",
            GitHubError::NotAllowed => "github.not-allowed",
            GitHubError::TooSlow => "github.too-slow",
            // For the person alone: it can have anything in it, so it never gets into the log.
            GitHubError::Refused(said) => {
                let details = Some(json!({ "said": said }));
                return Self::new(ErrorKind::User, "github.refused", message, details);
            }
            GitHubError::Git(error) => return error.into(),
            GitHubError::Code(error) => return error.into(),
            GitHubError::System(_) => return Self::internal(message),
        };
        Self::user(code, message)
    }
}

impl From<CreateError> for CommandError {
    fn from(error: CreateError) -> Self {
        let code = match error {
            CreateError::OtherBranch => "pull-request.other-branch",
            CreateError::NotPushed => "pull-request.not-pushed",
            CreateError::Taken => "pull-request.taken",
            CreateError::NothingNew => "pull-request.nothing-new",
            CreateError::NoSuchBase => "pull-request.no-such-base",
            CreateError::NoDrafts => "pull-request.no-drafts",
            CreateError::Unsure => "pull-request.unsure",
            CreateError::GitHub(error) => return error.into(),
        };
        Self::user(code, error.to_string())
    }
}

impl From<SendError> for CommandError {
    fn from(error: SendError) -> Self {
        let code = match error {
            SendError::Blank => "review.blank",
            SendError::AnotherPending => "review.another-pending",
            SendError::OwnPullRequest => "review.own-pull-request",
            SendError::PlaceGone => "review.place-gone",
            SendError::Unsure => "review.unsure",
            SendError::GitHub(error) => return error.into(),
            SendError::Record(error) => return error.into(),
        };
        Self::user(code, error.to_string())
    }
}

impl From<AnswerError> for CommandError {
    fn from(error: AnswerError) -> Self {
        let code = match error {
            AnswerError::Gone => "answer.gone",
            AnswerError::ReviewPending => "answer.review-pending",
            AnswerError::Unsure => "answer.unsure",
            AnswerError::GitHub(error) => return error.into(),
        };
        Self::user(code, error.to_string())
    }
}

impl From<TerminalError> for CommandError {
    fn from(error: TerminalError) -> Self {
        let code = match error {
            TerminalError::NotFound => "terminal.not-found",
            TerminalError::TooMany => "terminal.too-many",
            TerminalError::FolderMissing => "codebase.folder-missing",
            TerminalError::System(_) => return Self::internal(error),
        };
        Self::user(code, error.to_string())
    }
}

impl From<UpdateError> for CommandError {
    fn from(error: UpdateError) -> Self {
        let code = match error {
            UpdateError::Unreachable => "update.unreachable",
            UpdateError::Refused => "update.refused",
            UpdateError::NotInstalled => "update.not-installed",
            UpdateError::Changed => "update.changed",
            UpdateError::UnderWay => "update.under-way",
            UpdateError::Nothing => "update.nothing",
        };
        Self::user(code, error.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_give_the_page_only_an_id_for_an_internal_error() {
        let error = CommandError::internal("the disk at /Users/someone is full");

        let page = serde_json::to_value(&error).unwrap();

        assert_eq!(page["kind"], "internal");
        assert!(!page.to_string().contains("/Users/someone"));
        let id = page["details"]["id"].as_str().expect("an id");
        assert!(Uuid::try_parse(id).is_ok());
    }

    #[test]
    fn should_give_each_internal_error_its_own_id() {
        let first = CommandError::internal("a fault");
        let second = CommandError::internal("a fault");

        assert_ne!(first.details, second.details);
    }

    #[test]
    fn should_cut_a_long_input_message() {
        let error = CommandError::input("x".repeat(1_000_000));

        assert_eq!(error.message.chars().count(), INPUT_MESSAGE_LIMIT);
    }

    #[test]
    fn should_give_the_page_a_code_for_what_a_person_can_act_on_and_an_id_for_the_rest() {
        let page = |error| serde_json::to_value(CommandError::from(error)).unwrap();

        assert_eq!(
            page(RecordError::ProjectChanged),
            json!({"kind": "user", "code": "project.changed", "message": "The project was changed since it was read."})
        );
        assert_eq!(
            page(RecordError::Damaged("line 3".into()))["code"],
            "records.damaged"
        );
        assert_eq!(
            page(RecordError::Storage("denied".into()))["code"],
            "app.internal"
        );
    }
}
