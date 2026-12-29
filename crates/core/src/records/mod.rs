//! What a person keeps in Strander: workspaces, in each its projects, and in each project its items: plans and documents.
//! A workspace has items of its own too, the plans and documents that belong to no project and scratches, and reminders. A
//! project has trackers beside its items, with its work as tickets. Both have announcements.
//!
//! [`Records`] is the only way to them, and its functions are what a service would offer: each is async, a new record's
//! id comes from the caller, a change names the revision it was made on, and whatever is in a workspace is reached
//! through the id of that workspace. Today a database on the Mac is behind them, which also keeps what was changed, by
//! whom and when. A service takes its place behind the same functions.

mod across;
mod code;
mod content;
mod database;
mod error;
mod home;
mod people;
mod places;
mod saving;
mod tracker;

use std::path::Path;

use tokio::task;

pub use across::{
    Activity, ActivityOfPlace, ChangedText, Count, DayOfWork, Destination, Did, Finished,
    FinishedTicket, Found, FoundGroup, FoundKind, FoundRecord, FoundRecords, FoundWhat, LateTicket,
    MOST_DAYS, NamedTicket, PlaceOfWork, ProjectProgress, Pulse, RunningSprint, TakenBack,
    TextStates, Whereabouts,
};
pub use code::{
    Codebase, CodebaseFolder, DiffSide, MOST_CODEBASES, MOST_REVIEW_COMMENTS, Review, ReviewAt,
    ReviewComment, ReviewSpot,
};
pub use content::{
    Background, Bend, Canvas, CanvasColour, CanvasEdge, CanvasNode, Content, Decision, Document,
    Folder, GroupNode, Item, ItemDetails, ItemKind, ItemNode, ItemSummary, LineEnd, LineStyle,
    Look, MOST_FOLDERS, MOST_ITEMS, Page, PageNode, Paper, Part, PartState, Plan, RecentItem,
    Scratch, Screens, Section, Shape, ShapeNode, Side, TextNode, Width,
};
pub use database::{Actor, AppName};
use database::{Hooks, Store};
pub use error::RecordError;
pub use home::{
    Announcement, AnnouncementDetails, MOST_ANNOUNCEMENTS, MOST_PINS, MOST_REMINDERS, Pin, PinPage,
    PinnedKind, Reminder, ReminderDetails,
};
pub use people::CommentText;
pub use places::{
    Colour, LastSaved, MOST_PROJECTS, MOST_WORKSPACES, Project, ProjectDetails, Workspace,
};
pub use tracker::{
    Attachment, Board, Column, ColumnMeaning, Comment, Criterion, Labels, LinkedPullRequest,
    LinkedTicket, MOST_ATTACHMENTS, MOST_BYTES, MOST_COMMENTS, MOST_CRITERIA, MOST_SPRINTS,
    MOST_TICKETS, MOST_TRACKERS, Points, Priority, Sprint, SprintDays, SprintDetails, SprintResult,
    SprintState, Ticket, TicketKind, TicketProperty, TicketSpot, TicketStart, TicketSummary,
    TicketText, Tracker, TrackerAt, TrackerDetails, TrackerKey, TrackerSummary,
};

/// Who keeps files beside the database: the attachments, and the files of an older Strander.
const HOOKS: Hooks = Hooks {
    before_open: tracker::ticket::tidy,
    fill_new: across::importing::import,
    opened: across::importing::set_aside,
    changed: tracker::ticket::remove_deleted,
};

/// The person's records. Clones share them.
#[derive(Debug, Clone)]
pub struct Records(Store);

impl Records {
    /// The records kept in `data_folder`, which the first call creates. Nothing is read until then.
    pub fn new(data_folder: &Path) -> Self {
        Self(Store::new(data_folder, None, HOOKS))
    }

    /// The same records for an app that the person let use Strander. What it changes is kept as its own doing.
    pub fn for_app(&self, app: AppName) -> Self {
        Self(self.0.by(Actor::App(app)))
    }

    /// The same records without Personal, for an app that the person did not let use it. Nothing here lists, finds or names what
    /// is in it. An id of something there still opens it, so whoever takes ids from an app looks each one up first, with
    /// [`Records::whereabouts`] or [`Records::list_workspaces`].
    pub fn without_personal(&self) -> Self {
        Self(self.0.without_personal())
    }

    /// The same, but when there are none yet the first call copies those that Strander kept in `former_folder` while it was
    /// called Rover.
    pub fn new_or_from(data_folder: &Path, former_folder: &Path) -> Self {
        Self(Store::new(data_folder, Some(former_folder), HOOKS))
    }

    /// Runs `work` on the blocking pool, because it waits for the disk.
    async fn on_disk<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Store) -> Result<T, RecordError> + Send + 'static,
    ) -> Result<T, RecordError> {
        let store = self.0.clone();
        task::spawn_blocking(move || work(&store))
            .await
            .map_err(|error| RecordError::Storage(error.to_string()))?
    }
}
