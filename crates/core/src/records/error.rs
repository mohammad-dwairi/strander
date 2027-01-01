use super::code::codebase::MOST_CODEBASES;
use super::code::linked_folder::MOST_LINKED_FOLDERS;
use super::code::review::MOST_REVIEW_COMMENTS;
use super::content::folder::MOST_FOLDERS;
use super::content::item::{MOST_ITEMS, Page};
use super::home::pin::MOST_PINS;
use super::home::pinned_note::MOST_PINNED_NOTES;
use super::home::reminder::MOST_REMINDERS;
use super::places::project::MOST_PROJECTS;
use super::places::workspace::MOST_WORKSPACES;
use super::question::MOST_QUESTIONS;
use super::tracker::board::MOST_TRACKERS;
use super::tracker::sprint::MOST_SPRINTS;
use super::tracker::ticket::{
    MOST_ATTACHMENTS, MOST_BYTES, MOST_COMMENTS, MOST_CRITERIA, MOST_TICKETS,
};

/// Why something could not be done with the records.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum RecordError {
    #[error("The workspace does not exist.")]
    WorkspaceNotFound,
    #[error("The workspace was changed since it was read.")]
    WorkspaceChanged,
    #[error("Personal keeps its name.")]
    PersonalStays,
    #[error("There are {MOST_WORKSPACES} workspaces already.")]
    TooManyWorkspaces,
    #[error("The project does not exist in this workspace.")]
    ProjectNotFound,
    #[error("The project was changed since it was read.")]
    ProjectChanged,
    #[error("The workspace has {MOST_PROJECTS} projects already.")]
    TooManyProjects,
    #[error("Only the person writes the instructions for AI.")]
    OnlyPersonInstructs,
    #[error("The person keeps this closed to AI.")]
    ClosedToAi,
    #[error("The item does not exist in this place.")]
    ItemNotFound,
    #[error("The item was changed since it was read.")]
    ItemChanged,
    #[error("Only a document has versions.")]
    NoDocument,
    #[error("The document has no such version.")]
    VersionNotFound,
    #[error("The comment is closed.")]
    CommentClosed,
    #[error("The document has as many comments as it can have.")]
    TooManyDocumentComments,
    #[error("An item keeps its kind.")]
    ItemOfOtherKind,
    #[error("Scratches and reminders are in Personal alone, and in none of its projects.")]
    ItemElsewhere,
    #[error("A tour is in a project, because only a project has code.")]
    TourWithoutProject,
    #[error("A scratch is in no folder.")]
    ScratchInFolder,
    #[error("The folder does not exist in this place.")]
    FolderNotFound,
    #[error("The folder was renamed since it was read.")]
    FolderChanged,
    #[error("Another folder there has that name.")]
    FolderNameTaken,
    #[error("A folder cannot be in itself.")]
    FolderInItself,
    #[error("There are {MOST_FOLDERS} folders here already.")]
    TooManyFolders,
    #[error("An item cannot be linked to itself.")]
    LinkToItself,
    #[error("It is in this place already.")]
    AlreadyThere,
    #[error("There are {MOST_ITEMS} items in this place already.")]
    TooManyItems,
    #[error("The reminder does not exist in this workspace.")]
    ReminderNotFound,
    #[error("The reminder was changed since it was read.")]
    ReminderChanged,
    #[error("There are {MOST_REMINDERS} reminders already.")]
    TooManyReminders,
    #[error("The pinned note does not exist there.")]
    PinnedNoteNotFound,
    #[error("The pinned note was changed since it was read.")]
    PinnedNoteChanged,
    #[error("There are {MOST_PINNED_NOTES} pinned notes there already.")]
    TooManyPinnedNotes,
    #[error("There are {MOST_PINS} things pinned there already.")]
    TooManyPins,
    #[error("The question does not exist in this project.")]
    QuestionNotFound,
    #[error("The question was changed since it was read.")]
    QuestionChanged,
    #[error("The question is decided. Only the person can open it again.")]
    QuestionDecided,
    #[error("Only the person decides a question, opens one again or deletes one.")]
    OnlyPersonDecides,
    #[error("The project has {MOST_QUESTIONS} questions already.")]
    TooManyQuestions,
    #[error("The codebase does not exist in this project.")]
    CodebaseNotFound,
    #[error("The project has that folder already.")]
    CodebaseLinked,
    #[error(
        "The folder is the home folder, has it in it, or is one of Strander's own or of Git's."
    )]
    CodebaseTooWide,
    #[error("There is no such folder.")]
    NoCodebase,
    #[error("The project has {MOST_CODEBASES} codebases already.")]
    TooManyCodebases,
    #[error("The folder is not linked to this project.")]
    LinkedFolderNotFound,
    #[error("The project has {MOST_LINKED_FOLDERS} linked folders already.")]
    TooManyLinkedFolders,
    #[error("The summary of the review was written since it was read.")]
    ReviewChanged,
    #[error("The comment does not exist in this review.")]
    ReviewCommentNotFound,
    #[error("The comment of the review was changed since it was read.")]
    ReviewCommentChanged,
    #[error("The review has {MOST_REVIEW_COMMENTS} comments already.")]
    TooManyReviewComments,
    #[error("The tracker does not exist in this project.")]
    TrackerNotFound,
    #[error("The tracker was changed since it was read.")]
    TrackerChanged,
    #[error("Another tracker of the workspace has that key.")]
    TrackerKeyTaken,
    #[error("The project has {MOST_TRACKERS} trackers already.")]
    TooManyTrackers,
    #[error("The column does not exist in this tracker.")]
    ColumnNotFound,
    #[error("The sprint does not exist in this tracker.")]
    SprintNotFound,
    #[error("The sprint was changed since it was read.")]
    SprintChanged,
    #[error("The sprint was started before.")]
    SprintStarted,
    #[error("Another sprint of the tracker is running.")]
    SprintRunning,
    #[error("The sprint is not running.")]
    SprintNotRunning,
    #[error("Nothing goes into a sprint that is finished.")]
    SprintFinished,
    #[error("The tracker has {MOST_SPRINTS} sprints already.")]
    TooManySprints,
    #[error("The ticket does not exist in this tracker.")]
    TicketNotFound,
    #[error("The ticket was written since it was read.")]
    TicketChanged,
    #[error("A ticket of this kind cannot have that.")]
    TicketDoesNotFit,
    #[error("The tracker has {MOST_TICKETS} tickets already.")]
    TooManyTickets,
    #[error("The criterion does not exist in this ticket.")]
    CriterionNotFound,
    #[error("The ticket has {MOST_CRITERIA} criteria already.")]
    TooManyCriteria,
    #[error("The comment does not exist in this ticket.")]
    CommentNotFound,
    #[error("The comment was changed since it was read.")]
    CommentChanged,
    #[error("The ticket has {MOST_COMMENTS} comments already.")]
    TooManyComments,
    #[error("The file of the page is none that can be read.")]
    PageUnreadable,
    #[error("The file of the page has more than {} signs.", Page::MOST)]
    PageTooLarge,
    #[error("The file of the page has no text in UTF-8.")]
    PageNoText,
    #[error("The attachment does not exist in this ticket.")]
    AttachmentNotFound,
    #[error("The file is none that can be read.")]
    AttachmentUnreadable,
    #[error("The file has more than {MOST_BYTES} bytes.")]
    AttachmentTooLarge,
    #[error("The ticket has {MOST_ATTACHMENTS} attachments already.")]
    TooManyAttachments,
    #[error("Strander's copy of the file is gone.")]
    AttachmentMissing,
    #[error("The file could not be written there.")]
    AttachmentNotSaved,
    #[error("A file of this kind is only saved, and never opened.")]
    AttachmentNotOpened,
    #[error("The change is not known any more.")]
    ChangeNotFound,
    #[error("The change was undone already.")]
    ChangeUndone,
    #[error("What the change touched was changed since.")]
    ChangedSince,
    #[error("A change of this kind cannot be undone.")]
    ChangeStays,
    #[error("A newer version of Strander wrote the records.")]
    NewerVersion,
    #[error("The records are damaged: {0}")]
    Damaged(String),
    #[error("The records could not be read or written: {0}")]
    Storage(String),
}
