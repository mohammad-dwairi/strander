//! What a person keeps in Strander: workspaces, in each its projects, and in each project its items: plans and documents.
//! A workspace has items of its own too, the plans and documents that belong to no project and scratches, and reminders. A
//! project has trackers beside its items, with its work as tickets. Both have announcements.
//!
//! [`Records`] is the only way to them, and its functions are what a service would offer: each is async, a new record's
//! id comes from the caller, a change names the revision it was made on, and whatever is in a workspace is reached
//! through the id of that workspace. Today a database on the Mac is behind them, which also keeps what was changed, by
//! whom and when. A service takes its place behind the same functions.

mod activity;
mod actor;
mod announcement;
mod attachment;
mod canvas;
mod codebase;
mod folder;
mod item;
mod model;
mod page_file;
mod pin;
mod reminder;
mod review;
mod search;
mod store;
mod ticket;
mod tracker;

use std::path::{Path, PathBuf};

use tokio::task;

use crate::github::GitHubRepository;
use crate::local::LocalError;
use crate::values::{Id, Line, Text};
pub use activity::{Activity, ActivityOfPlace, ChangedText, Did, TakenBack, TextStates};
pub use actor::{Actor, AppName};
pub use announcement::{Announcement, AnnouncementDetails};
use attachment::can_open;
pub use attachment::{Attachment, attachment_name};
pub use canvas::{
    Background, Bend, Canvas, CanvasColour, CanvasEdge, CanvasNode, GroupNode, ItemNode, LineEnd,
    LineStyle, PageNode, Paper, Shape, ShapeNode, Side, TextNode,
};
pub use codebase::{Codebase, CodebaseFolder};
pub use folder::{Destination, Folder};
pub use item::{
    Content, Decision, Document, Item, ItemDetails, ItemKind, ItemSummary, Look, Page, Part,
    PartState, Plan, RecentItem, Scratch, Screens, Section, Width,
};
pub use model::{Colour, LastSaved, Project, ProjectDetails, Workspace};
pub use pin::{Pin, PinPage, PinnedKind};
pub use reminder::{Reminder, ReminderDetails};
pub use review::{DiffSide, Review, ReviewAt, ReviewComment, ReviewSpot};
pub use search::{Found, FoundGroup, FoundKind, FoundRecord, FoundRecords, FoundWhat, Whereabouts};
use store::Store;
pub use ticket::{
    Comment, CommentText, Criterion, Labels, LinkedPullRequest, LinkedTicket, Points, Priority,
    Ticket, TicketKind, TicketProperty, TicketSpot, TicketStart, TicketSummary, TicketText,
};
pub use tracker::{
    Board, Column, ColumnMeaning, Sprint, SprintDays, SprintDetails, SprintResult, SprintState,
    Tracker, TrackerAt, TrackerDetails, TrackerKey, TrackerSummary,
};

/// The most workspaces Strander keeps.
pub const MOST_WORKSPACES: usize = 50;
/// The most projects a workspace has, so that its list stays quick to read and to draw.
pub const MOST_PROJECTS: usize = 500;

/// The most items a project has, and a workspace of its own, so that its contents stay quick to read and to draw.
pub const MOST_ITEMS: usize = 500;
/// The most folders a project has.
pub const MOST_FOLDERS: usize = 200;
/// The most codebases a project has.
pub const MOST_CODEBASES: usize = 50;
/// The most comments a review has before it is sent.
pub const MOST_REVIEW_COMMENTS: usize = 200;
/// The most reminders a workspace has, with the ones that are done.
pub const MOST_REMINDERS: usize = 500;
/// The most announcements on one home page. All of them are always in sight there, so there are few.
pub const MOST_ANNOUNCEMENTS: usize = 6;
/// The most things that are pinned to one home page, for the same reason.
pub const MOST_PINS: usize = 12;
/// The most trackers a project has.
pub const MOST_TRACKERS: usize = 50;
/// The most sprints a tracker has, with the finished ones.
pub const MOST_SPRINTS: usize = 500;
/// The most tickets a tracker has, with its epics and subtasks, so that its board stays quick to read and to draw.
pub const MOST_TICKETS: usize = 5000;
/// The most criteria a ticket has.
pub const MOST_CRITERIA: usize = 100;
/// The most comments a ticket has.
pub const MOST_COMMENTS: usize = 1000;
/// The most files that are attached to a ticket.
pub const MOST_ATTACHMENTS: usize = 50;
/// The most bytes of an attached file, 100 MB.
pub const MOST_BYTES: u32 = 100_000_000;

/// The person's records. Clones share them.
#[derive(Debug, Clone)]
pub struct Records(Store);

impl Records {
    /// The records kept in `data_folder`, which the first call creates. Nothing is read until then.
    pub fn new(data_folder: &Path) -> Self {
        Self(Store::new(data_folder, None))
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
        Self(Store::new(data_folder, Some(former_folder)))
    }

    /// Every workspace, Personal first and then the oldest. Everybody has Personal, also at the first start.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn list_workspaces(&self) -> Result<Vec<Workspace>, RecordError> {
        self.on_disk(Store::list_workspaces).await
    }

    /// Creates the workspace `id`. A second call with the same id gives the workspace that is there, so a call whose
    /// answer was lost can be made again.
    ///
    /// # Errors
    ///
    /// Fails when there are [`MOST_WORKSPACES`] beside Personal already, and when the records cannot be read or written.
    pub async fn create_workspace(&self, id: Id, name: Line<80>) -> Result<Workspace, RecordError> {
        self.on_disk(move |store| store.create_workspace(id, name))
            .await
    }

    /// Gives the workspace `id` another name, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when it is Personal, when the workspace is gone or was changed since, and when the records cannot be read or written.
    pub async fn change_workspace(
        &self,
        id: Id,
        revision: u32,
        name: Line<80>,
    ) -> Result<Workspace, RecordError> {
        self.on_disk(move |store| store.change_workspace(id, revision, name))
            .await
    }

    /// When an item of `workspace` was last saved, of any of its projects or of the workspace itself, or a reminder. A link
    /// and a deletion count too. The dates of the workspace and of its projects are in these.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn last_saved(&self, workspace: Id) -> Result<LastSaved, RecordError> {
        self.on_disk(move |store| store.last_saved(workspace)).await
    }

    /// Every project of `workspace`, the oldest first.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_projects(&self, workspace: Id) -> Result<Vec<Project>, RecordError> {
        self.on_disk(move |store| store.list_projects(workspace))
            .await
    }

    /// Creates the project `id` in `workspace`. A second call with the same ids gives the project that is there.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist or has [`MOST_PROJECTS`] already, when another workspace has a project of
    /// that id, and when the records cannot be read or written.
    pub async fn create_project(
        &self,
        workspace: Id,
        id: Id,
        details: ProjectDetails,
    ) -> Result<Project, RecordError> {
        self.on_disk(move |store| store.create_project(workspace, id, details))
            .await
    }

    /// Replaces the details and the colour of the project `id` of `workspace`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, when the project is not in it or was changed since, and when the records
    /// cannot be read or written.
    pub async fn change_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ProjectDetails,
        colour: Colour,
    ) -> Result<Project, RecordError> {
        self.on_disk(move |store| store.change_project(workspace, id, revision, details, colour))
            .await
    }

    /// Deletes the project `id` of `workspace` and its items for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_project`] does.
    pub async fn delete_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_project(workspace, id, revision))
            .await
    }

    /// Every item of the project `project` of `workspace`, or of the workspace itself without a project, the oldest first
    /// and without what is written in it. The other functions on items name their place the same way.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_items(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<ItemSummary>, RecordError> {
        self.on_disk(move |store| store.list_items(workspace, project))
            .await
    }

    /// The `most` items of `workspace` that were changed last, of any of its projects and of the workspace itself, the
    /// last one first.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_recent_items(
        &self,
        workspace: Id,
        most: usize,
    ) -> Result<Vec<RecentItem>, RecordError> {
        self.on_disk(move |store| store.list_recent_items(workspace, most))
            .await
    }

    /// The item `id`, whole.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, and when the records cannot be read.
    pub async fn read_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |store| store.read_item(workspace, project, id))
            .await
    }

    /// Creates the item `id` in `folder`, or at the top level without one. Every place has all kinds but
    /// scratches, which are in Personal itself. A second call with the same ids gives the item that is there. One that is in
    /// another place is not found.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, when the place has [`MOST_ITEMS`] already or has no items
    /// of that kind, when a scratch is given a folder, and when the records cannot be read or written.
    pub async fn create_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        folder: Option<Id>,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |store| store.create_item(workspace, project, id, folder, details))
            .await
    }

    /// Replaces what the item `id` says, when it still is at `revision`. A plan stays a plan, and a document a document.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, when the item was changed since or is of another kind,
    /// and when the records cannot be read or written.
    pub async fn change_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: ItemDetails,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |store| store.change_item(workspace, project, id, revision, details))
            .await
    }

    /// Deletes the item `id` and its links for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, when the item was changed since, and when the records
    /// cannot be read or written.
    pub async fn delete_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_item(workspace, project, id, revision))
            .await
    }

    /// Links two items of one place to each other. A link has no direction, belongs to neither item and changes the
    /// revision of none. Two that are linked stay so.
    ///
    /// # Errors
    ///
    /// Fails when the project or one of the items in it does not exist, when both are the same, and when the records
    /// cannot be read or written.
    pub async fn link_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.link_items(workspace, project, one, other))
            .await
    }

    /// Takes away the link between two items, if there is one.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, and when the records cannot be read or written.
    pub async fn unlink_items(
        &self,
        workspace: Id,
        project: Option<Id>,
        one: Id,
        other: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.unlink_items(workspace, project, one, other))
            .await
    }

    /// Puts the item `id` into `folder`, or at the top level without one: right before the folder or item `before` there,
    /// or after everything without one or when it is somewhere else by now. Where an item is says nothing of what is
    /// written in it, so its revision and its links stay, and the last move wins.
    ///
    /// # Errors
    ///
    /// Fails when the project, or the item or the folder in it, does not exist, when a scratch is given a folder, and
    /// when the records cannot be read or written.
    pub async fn move_item(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        folder: Option<Id>,
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.move_item(workspace, project, id, folder, before))
            .await
    }

    /// Moves the item or the folder `id` out of its place into another project or workspace, behind everything there. A folder
    /// takes all that is in it along. The links to what stays behind and the pins there are gone by it, and what the changes
    /// say of what was moved goes along. No revision changes.
    ///
    /// # Errors
    ///
    /// Fails when one of the two places or the folder in the new one does not exist, when the item or the folder is not in the
    /// old one, when it is a scratch, when the new place is full or is the old one, when a folder there has the same name,
    /// and when the records cannot be read or written.
    pub async fn move_elsewhere(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        to: Destination,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.move_elsewhere(workspace, project, id, to))
            .await
    }

    /// Every folder of the place, at any depth, the oldest first. Each names the one that it is in.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::list_items`] does.
    pub async fn list_folders(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Folder>, RecordError> {
        self.on_disk(move |store| store.list_folders(workspace, project))
            .await
    }

    /// Creates the folder `id` in `parent`, or at the top level without one. A second call with the same ids gives the
    /// folder that is there. One that is in another place is not found.
    ///
    /// # Errors
    ///
    /// Fails when the project or the parent in it does not exist, when the parent has a folder of that name, when the
    /// place has [`MOST_FOLDERS`] already, and when the records cannot be read or written.
    pub async fn create_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        parent: Option<Id>,
        name: Line<80>,
    ) -> Result<Folder, RecordError> {
        self.on_disk(move |store| store.create_folder(workspace, project, id, parent, name))
            .await
    }

    /// Gives the folder `id` another name, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, when the folder was renamed since, when another one
    /// beside it has the name, and when the records cannot be read or written.
    pub async fn change_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        name: Line<80>,
    ) -> Result<Folder, RecordError> {
        self.on_disk(move |store| store.change_folder(workspace, project, id, revision, name))
            .await
    }

    /// Puts the folder `id`, with all that is in it, into `parent`, or at the top level without one, before `before` as
    /// [`Records::move_item`] does. Its revision stays, and the last move wins.
    ///
    /// # Errors
    ///
    /// Fails when the project or one of the folders in it does not exist, when `parent` is the folder or is in it, when
    /// `parent` has a folder of that name, and when the records cannot be read or written.
    pub async fn move_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        parent: Option<Id>,
        before: Option<Id>,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.move_folder(workspace, project, id, parent, before))
            .await
    }

    /// Deletes the folder `id`, when it still is at `revision`. Nothing that is written goes with it: what is in it
    /// moves to where the folder was.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, when the folder was renamed since, when a folder in
    /// it has the name of one beside it, and when the records cannot be read or written.
    pub async fn delete_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_folder(workspace, project, id, revision))
            .await
    }

    /// Puts what is in the folder `id`, or at the top level without one, into the order of its names, the folders first.
    /// What is in an inner folder keeps its order, and so do the scratches of a workspace.
    ///
    /// # Errors
    ///
    /// Fails when the project or the folder in it does not exist, and when the records cannot be read or written.
    pub async fn sort_folder(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Option<Id>,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.sort_folder(workspace, project, id))
            .await
    }

    /// Every reminder of `workspace`, the oldest first, with the ones that are done.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn list_reminders(&self, workspace: Id) -> Result<Vec<Reminder>, RecordError> {
        self.on_disk(move |store| store.list_reminders(workspace))
            .await
    }

    /// Creates the reminder `id`. A second call with the same ids gives the reminder that is there. When there are
    /// [`MOST_REMINDERS`], the one that was done first goes for it.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, when it has [`MOST_REMINDERS`] of which none is done, and when the
    /// records cannot be read or written.
    pub async fn create_reminder(
        &self,
        workspace: Id,
        id: Id,
        details: ReminderDetails,
    ) -> Result<Reminder, RecordError> {
        self.on_disk(move |store| store.create_reminder(workspace, id, details))
            .await
    }

    /// Replaces what the reminder `id` says and whether it is done, when it still is at `revision`. One that stays done
    /// keeps the moment.
    ///
    /// # Errors
    ///
    /// Fails when the reminder does not exist in the workspace or was changed since, and when the records cannot be read
    /// or written.
    pub async fn change_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ReminderDetails,
        is_done: bool,
    ) -> Result<Reminder, RecordError> {
        self.on_disk(move |store| store.change_reminder(workspace, id, revision, details, is_done))
            .await
    }

    /// Deletes the reminder `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_reminder`] does.
    pub async fn delete_reminder(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_reminder(workspace, id, revision))
            .await
    }

    /// What is pinned to the home page of `project`, or to Home without one, in the order in which it was.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_pins(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Pin>, RecordError> {
        self.on_disk(move |store| store.list_pins(workspace, project))
            .await
    }

    /// Pins the item or the tracker `id` of `project`, or of the workspace itself without one, to a home page, or takes it
    /// from there. What is as it is asked for stays so. It changes the revision of nothing.
    ///
    /// # Errors
    ///
    /// Fails when it does not exist there, when it is in no project and `page` is the one of its project, when there are
    /// [`MOST_PINS`] on the page, and when the records cannot be read or written.
    pub async fn set_pin(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        page: PinPage,
        is_pinned: bool,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.set_pin(workspace, project, id, page, is_pinned))
            .await
    }

    /// Every announcement of `project`, or of the workspace itself without one, the newest first.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_announcements(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Announcement>, RecordError> {
        self.on_disk(move |store| store.list_announcements(workspace, project))
            .await
    }

    /// Creates the announcement `id`. A second call with the same ids gives the one that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, when there are [`MOST_ANNOUNCEMENTS`] there, and when the records
    /// cannot be read or written.
    pub async fn create_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        details: AnnouncementDetails,
    ) -> Result<Announcement, RecordError> {
        self.on_disk(move |store| store.create_announcement(workspace, project, id, details))
            .await
    }

    /// Replaces what the announcement `id` says, when it still is at `revision`. Its author and its date stay.
    ///
    /// # Errors
    ///
    /// Fails when the announcement does not exist there or was changed since, and when the records cannot be read or
    /// written.
    pub async fn change_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: AnnouncementDetails,
    ) -> Result<Announcement, RecordError> {
        self.on_disk(move |store| {
            store.change_announcement(workspace, project, id, revision, details)
        })
        .await
    }

    /// Deletes the announcement `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_announcement`] does.
    pub async fn delete_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_announcement(workspace, project, id, revision))
            .await
    }

    /// Every codebase of `project`, the one that was linked first at the start.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_codebases(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<Codebase>, RecordError> {
        self.on_disk(move |store| store.list_codebases(workspace, project))
            .await
    }

    /// The codebase `id` of `project`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read.
    pub async fn read_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.read_codebase(workspace, project, id))
            .await
    }

    /// Links `folder` to `project` as the codebase `id`. A second call with the same ids gives the codebase that is there.
    /// Another project can have the same folder.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, has [`MOST_CODEBASES`] already or has that folder, and when the records
    /// cannot be read or written.
    pub async fn link_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        folder: CodebaseFolder,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.link_codebase(workspace, project, id, folder))
            .await
    }

    /// Lets Strander read the worktrees of the repository in the codebase `id`, or not any more.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read or written.
    pub async fn allow_worktrees(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        is_allowed: bool,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.allow_worktrees(workspace, project, id, is_allowed))
            .await
    }

    /// Lets Strander read the pull requests of one repository on GitHub for the codebase `id`, or none any more.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read or written.
    pub async fn allow_pull_requests(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        of: Option<GitHubRepository>,
    ) -> Result<Codebase, RecordError> {
        self.on_disk(move |store| store.allow_pull_requests(workspace, project, id, of))
            .await
    }

    /// What the person wants to say of a pull request, which can be nothing yet.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read.
    pub async fn read_review(&self, at: ReviewAt) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.read_review(&at)).await
    }

    /// Writes the summary of a review, over the one with `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the summary was written since, and when the records cannot be read or written.
    pub async fn write_summary(
        &self,
        at: ReviewAt,
        revision: u32,
        summary: Text<20_000>,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.write_summary(&at, revision, summary))
            .await
    }

    /// Adds the comment `id` to a review. A second call with the same ids changes nothing.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the review has [`MOST_REVIEW_COMMENTS`] already, and when the records cannot be read or written.
    pub async fn add_review_comment(
        &self,
        at: ReviewAt,
        id: Id,
        spot: ReviewSpot,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.add_review_comment(&at, id, spot, text))
            .await
    }

    /// Changes the comment `id` of a review.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the comment is not there or was changed since, and when the records cannot be read or written.
    pub async fn change_review_comment(
        &self,
        at: ReviewAt,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.change_review_comment(&at, id, revision, text))
            .await
    }

    /// Deletes the comment `id` of a review for good.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, when the comment is not there or was changed since, and when the records cannot be read or written.
    pub async fn delete_review_comment(
        &self,
        at: ReviewAt,
        id: Id,
        revision: u32,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.delete_review_comment(&at, id, revision))
            .await
    }

    /// Forgets the comments `sent` of a review, and with `is_whole` its summary too, because they are on GitHub now.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read or written.
    pub async fn review_sent(
        &self,
        at: ReviewAt,
        sent: Vec<Id>,
        is_whole: bool,
    ) -> Result<Review, RecordError> {
        self.on_disk(move |store| store.review_sent(&at, &sent, is_whole))
            .await
    }

    /// Takes the codebase `id` out of `project`, if it is there, with the reviews that were not sent. Its folder stays as it is.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist, and when the records cannot be read or written.
    pub async fn unlink_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.unlink_codebase(workspace, project, id))
            .await
    }

    /// Every tracker of `project`, the oldest first, with how much there is to do in it.
    ///
    /// # Errors
    ///
    /// Fails when the project is not in the workspace, and when the records cannot be read.
    pub async fn list_trackers(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<TrackerSummary>, RecordError> {
        self.on_disk(move |store| store.list_trackers(workspace, project))
            .await
    }

    /// The tracker `at` with its sprints and tickets, all that its board and its backlog show.
    ///
    /// # Errors
    ///
    /// Fails when the project or the tracker in it does not exist, and when the records cannot be read.
    pub async fn read_board(&self, at: TrackerAt) -> Result<Board, RecordError> {
        self.on_disk(move |store| store.read_board(at)).await
    }

    /// Creates the tracker `at`, with the columns that a new one has, and with a first sprint when it uses them. A second call
    /// with the same ids gives the tracker that is there.
    ///
    /// # Errors
    ///
    /// Fails when the project does not exist or has [`MOST_TRACKERS`] already, when another tracker of the workspace has
    /// the key, and when the records cannot be read or written.
    pub async fn create_tracker(
        &self,
        at: TrackerAt,
        key: TrackerKey,
        details: TrackerDetails,
    ) -> Result<Tracker, RecordError> {
        self.on_disk(move |store| store.create_tracker(at, key, details))
            .await
    }

    /// Replaces the details of the tracker, when it still is at `revision`. Its sprints and points stay when it uses them no
    /// more.
    ///
    /// # Errors
    ///
    /// Fails when the tracker does not exist or was changed since, and when the records cannot be read or written.
    pub async fn change_tracker(
        &self,
        at: TrackerAt,
        revision: u32,
        details: TrackerDetails,
    ) -> Result<Tracker, RecordError> {
        self.on_disk(move |store| store.change_tracker(at, revision, details))
            .await
    }

    /// Gives the column `id` of the tracker another name. The last one wins.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the column in it does not exist, and when the records cannot be read or written.
    pub async fn rename_column(
        &self,
        at: TrackerAt,
        id: Id,
        name: Line<40>,
    ) -> Result<Tracker, RecordError> {
        self.on_disk(move |store| store.rename_column(at, id, name))
            .await
    }

    /// Deletes the tracker with all of its tickets for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_tracker`] does.
    pub async fn delete_tracker(&self, at: TrackerAt, revision: u32) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_tracker(at, revision))
            .await
    }

    /// Plans the sprint `id`, behind all others. A second call with the same ids gives the sprint that is there.
    ///
    /// # Errors
    ///
    /// Fails when the tracker does not exist or has [`MOST_SPRINTS`] already, and when the records cannot be read or
    /// written.
    pub async fn create_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.create_sprint(at, id, details))
            .await
    }

    /// Replaces the goal and the days of the sprint `id`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the sprint in it does not exist, when the sprint was changed since, and when the records
    /// cannot be read or written.
    pub async fn change_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.change_sprint(at, id, revision, details))
            .await
    }

    /// Starts the sprint `id` with these details, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_sprint`] does, when the sprint was started before, and when another one runs.
    pub async fn start_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        details: SprintDetails,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.start_sprint(at, id, revision, details))
            .await
    }

    /// Finishes the sprint `id` and keeps what was done in it. Its tickets that are not done go to the sprint `next`, or back to
    /// the backlog without one.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or one of the sprints in it does not exist, when `id` does not run or `next` was started
    /// before, and when the records cannot be read or written.
    pub async fn finish_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        next: Option<Id>,
    ) -> Result<Sprint, RecordError> {
        self.on_disk(move |store| store.finish_sprint(at, id, next))
            .await
    }

    /// Deletes the sprint `id`, when it still is at `revision` and was not started. Its tickets go back to the backlog.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_sprint`] does, and when the sprint was started.
    pub async fn delete_sprint(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_sprint(at, id, revision))
            .await
    }

    /// The ticket `id` of the tracker, whole.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, and when the records cannot be read.
    pub async fn read_ticket(&self, at: TrackerAt, id: Id) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.read_ticket(at, id)).await
    }

    /// Creates the ticket `id` with these choices, at `spot`. A second call with the same ids gives the ticket that is there.
    ///
    /// # Errors
    ///
    /// Fails when the tracker does not exist or has [`MOST_TICKETS`] already, when a choice names something that does not
    /// exist or does not fit the kind, and when the records cannot be read or written.
    pub async fn create_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        start: TicketStart,
        properties: Vec<TicketProperty>,
        spot: TicketSpot,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.create_ticket(at, id, start, &properties, spot))
            .await
    }

    /// Replaces what is written in the ticket `id`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when the ticket was written since, and when the records
    /// cannot be read or written.
    pub async fn change_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
        text: TicketText,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.change_ticket(at, id, revision, text))
            .await
    }

    /// Makes choices about the ticket `id`, puts it somewhere else in the order of the tracker, or both. The last call wins, and
    /// the revision of what is written stays.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when a choice names something that does not exist or
    /// does not fit the kind, and when the records cannot be read or written.
    pub async fn arrange_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        properties: Vec<TicketProperty>,
        spot: Option<TicketSpot>,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.arrange_ticket(at, id, &properties, spot))
            .await
    }

    /// Deletes the ticket `id` for good, when it still is at `revision`, with its criteria, its comments and its subtasks. The
    /// tickets of an epic stay, and are in none then.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_ticket`] does.
    pub async fn delete_ticket(
        &self,
        at: TrackerAt,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.delete_ticket(at, id, revision))
            .await
    }

    /// Adds the criterion `id` to a ticket, behind all others. A second call with the same ids changes nothing.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when the ticket has [`MOST_CRITERIA`] already, and when
    /// the records cannot be read or written.
    pub async fn add_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: Line<500>,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.add_criterion(at, ticket, id, text))
            .await
    }

    /// Replaces the criterion `id` of a ticket. It is one line, so the last change wins.
    ///
    /// # Errors
    ///
    /// Fails when the criterion does not exist in that ticket, and when the records cannot be read or written.
    pub async fn change_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: Line<500>,
        is_done: bool,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.change_criterion(at, ticket, id, text, is_done))
            .await
    }

    /// Deletes the criterion `id` of a ticket for good.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_criterion`] does.
    pub async fn delete_criterion(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.delete_criterion(at, ticket, id))
            .await
    }

    /// Adds the comment `id` to a ticket. A second call with the same ids changes nothing.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket in it does not exist, when the ticket has [`MOST_COMMENTS`] already, and when
    /// the records cannot be read or written.
    pub async fn add_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.add_comment(at, ticket, id, text))
            .await
    }

    /// Replaces the text of the comment `id`, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails when the comment does not exist in that ticket or was changed since, and when the records cannot be read or
    /// written.
    pub async fn change_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
        text: CommentText,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.change_comment(at, ticket, id, revision, text))
            .await
    }

    /// Deletes the comment `id` for good, when it still is at `revision`.
    ///
    /// # Errors
    ///
    /// Fails as [`Records::change_comment`] does.
    pub async fn delete_comment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        revision: u32,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.delete_comment(at, ticket, id, revision))
            .await
    }

    /// Attaches a copy of the file at `from` to a ticket. A second call with the same id gives the ticket as it is.
    ///
    /// # Errors
    ///
    /// Fails when the tracker or the ticket does not exist, when it has [`MOST_ATTACHMENTS`] already, when `from` is no file
    /// that can be read or has more than [`MOST_BYTES`], and when the records cannot be read or written.
    pub async fn attach_file(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        from: PathBuf,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.attach_file(at, ticket, id, &from))
            .await
    }

    /// Writes an attached file to `to`, in the place of what is there.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the attachment does not exist, when its file is gone, when `to` cannot be written
    /// or is in Strander's own folder, and when the records cannot be read.
    pub async fn save_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: PathBuf,
    ) -> Result<(), RecordError> {
        self.on_disk(move |store| store.save_attachment(at, ticket, id, &to))
            .await
    }

    /// Writes a copy of what is in Strander for others to where the person chose, in the place of the file that is there.
    ///
    /// # Errors
    ///
    /// Fails when the file cannot be written, and when it would be one of Strander's own.
    pub async fn save_file(&self, bytes: Vec<u8>, to: PathBuf) -> Result<(), RecordError> {
        self.on_disk(move |store| store.write_where_chosen(&mut bytes.as_slice(), &to))
            .await
    }

    /// What the file of HTML at `from` is as a page, to create it with [`Records::create_item`]. Nothing is kept of it yet.
    ///
    /// # Errors
    ///
    /// Fails when `from` is no file that can be read, no text in UTF-8, or longer than [`Page::MOST`].
    pub async fn read_page_file(&self, from: PathBuf) -> Result<ItemDetails, RecordError> {
        self.on_disk(move |_| page_file::page_in(&from)).await
    }

    /// Makes a file of an attachment for another app to open, and gives its path. It is there until the next launch.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the attachment does not exist, when it is of a kind that is never opened, when
    /// its file is gone, and when the records cannot be read or the file cannot be written.
    pub async fn lend_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<PathBuf, RecordError> {
        self.on_disk(move |store| store.lend_attachment(at, ticket, id))
            .await
    }

    /// Deletes an attached file for good, Strander's copy of it too.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the attachment does not exist, and when the records cannot be read or written.
    pub async fn delete_attachment(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.delete_attachment(at, ticket, id))
            .await
    }

    /// Links a ticket to a plan, a document or a canvas of its project, or takes the link away.
    ///
    /// # Errors
    ///
    /// Fails when the tracker, the ticket or the item does not exist, and when the records cannot be read or written.
    pub async fn link_ticket(
        &self,
        at: TrackerAt,
        ticket: Id,
        item: Id,
        is_linked: bool,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.link_ticket(at, ticket, item, is_linked))
            .await
    }

    /// Links a ticket to a pull request of a codebase of its project, by a link with the id `id`. A link that is there stays.
    ///
    /// # Errors
    ///
    /// Fails when the ticket or the codebase is not in the project, and when the records cannot be read or written.
    pub async fn link_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
        to: ReviewAt,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.link_pull_request(at, ticket, id, &to))
            .await
    }

    /// Takes the link `id` of a ticket to a pull request away. One that is not there is no failure.
    ///
    /// # Errors
    ///
    /// Fails when there is no such ticket, and when the records cannot be read or written.
    pub async fn unlink_pull_request(
        &self,
        at: TrackerAt,
        ticket: Id,
        id: Id,
    ) -> Result<Ticket, RecordError> {
        self.on_disk(move |store| store.unlink_pull_request(at, ticket, id))
            .await
    }

    /// The tickets of a project that are linked to a pull request.
    ///
    /// # Errors
    ///
    /// Fails when the project or the codebase in it does not exist, and when the records cannot be read.
    pub async fn list_tickets_of_pull_request(
        &self,
        of: ReviewAt,
    ) -> Result<Vec<LinkedTicket>, RecordError> {
        self.on_disk(move |store| store.list_tickets_of_pull_request(&of))
            .await
    }

    /// Every ticket of `project` that is linked to `item`, of any tracker, the one that was linked first at the start.
    ///
    /// # Errors
    ///
    /// Fails when the project or the item in it does not exist, and when the records cannot be read.
    pub async fn list_linked_tickets(
        &self,
        workspace: Id,
        project: Id,
        item: Id,
    ) -> Result<Vec<LinkedTicket>, RecordError> {
        self.on_disk(move |store| store.list_linked_tickets(workspace, project, item))
            .await
    }

    /// What was done last in a project, or in all of the workspace without one, the last first and at most `most`: the items
    /// and tickets that were created and changed, by the person and by apps, with who did it. What was undone says so, and
    /// what was deleted for good is not there.
    ///
    /// # Errors
    ///
    /// Fails when the workspace or the project in it does not exist, and when the records cannot be read.
    pub async fn list_activity(
        &self,
        workspace: Id,
        project: Option<Id>,
        most: usize,
    ) -> Result<Vec<Activity>, RecordError> {
        self.on_disk(move |store| store.list_activity(workspace, project, most))
            .await
    }

    /// What was written before and after the change `id`, or nothing when it changed no text.
    ///
    /// # Errors
    ///
    /// Fails when the change is not known any more, and when the records cannot be read.
    pub async fn read_change(
        &self,
        workspace: Id,
        id: u32,
    ) -> Result<Option<ChangedText>, RecordError> {
        self.on_disk(move |store| store.read_change(workspace, id))
            .await
    }

    /// Takes back what the change `id` did, all of it or nothing. What was changed since stays: only the parts that the change
    /// touched go back. An undoing is a change of its own, so to undo that one does it again.
    ///
    /// # Errors
    ///
    /// Fails when the change is not known any more, when it was undone already or is none that can be undone, when what it
    /// touched was changed since, and when the records cannot be read or written.
    pub async fn undo_change(&self, workspace: Id, id: u32) -> Result<(), RecordError> {
        self.on_disk(move |store| store.undo_change(workspace, id))
            .await
    }

    /// The projects, items, trackers and tickets of every workspace that have all the words of `text` in them, at most `most`. The ones with
    /// the words in their names come first.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn search(&self, text: Line<200>, most: usize) -> Result<Vec<Found>, RecordError> {
        self.on_disk(move |store| store.search(&text, most)).await
    }

    /// The same in one workspace, or in one project of it, with at most `most` of each group.
    ///
    /// # Errors
    ///
    /// Fails when the workspace or the project in it does not exist, and when the records cannot be read.
    pub async fn search_in(
        &self,
        workspace: Id,
        project: Option<Id>,
        text: Line<200>,
        most: usize,
    ) -> Result<FoundRecords, RecordError> {
        self.on_disk(move |store| store.search_in(workspace, project, &text, most))
            .await
    }

    /// The project, the item, the tracker or the ticket `id` of a workspace, or nothing when it has none, also when another
    /// workspace has it.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn look_up(&self, workspace: Id, id: Id) -> Result<Option<FoundRecord>, RecordError> {
        self.on_disk(move |store| store.look_up(workspace, id))
            .await
    }

    /// Where the project, the item, the tracker or the ticket `id` is, or nothing when there is none.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn whereabouts(&self, id: Id) -> Result<Option<Whereabouts>, RecordError> {
        self.on_disk(move |store| store.whereabouts(id)).await
    }

    /// The tickets that are called `key` and `number`, as in `PAY-12`. Two workspaces can each have one.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn tickets_named(
        &self,
        key: TrackerKey,
        number: u32,
    ) -> Result<Vec<Whereabouts>, RecordError> {
        self.on_disk(move |store| store.tickets_named(&key, number))
            .await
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
    #[error("The item does not exist in this place.")]
    ItemNotFound,
    #[error("The item was changed since it was read.")]
    ItemChanged,
    #[error("An item keeps its kind.")]
    ItemOfOtherKind,
    #[error("Scratches and reminders are in Personal alone, and in none of its projects.")]
    ItemElsewhere,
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
    #[error("A file of items that an older Strander wrote is damaged: {0}")]
    ItemsDamaged(String),
    #[error("The reminder does not exist in this workspace.")]
    ReminderNotFound,
    #[error("The reminder was changed since it was read.")]
    ReminderChanged,
    #[error("There are {MOST_REMINDERS} reminders already.")]
    TooManyReminders,
    #[error("A file of reminders that an older Strander wrote is damaged: {0}")]
    RemindersDamaged(String),
    #[error("The announcement does not exist there.")]
    AnnouncementNotFound,
    #[error("The announcement was changed since it was read.")]
    AnnouncementChanged,
    #[error("Personal itself has no announcements.")]
    AnnouncementElsewhere,
    #[error("There are {MOST_ANNOUNCEMENTS} announcements there already.")]
    TooManyAnnouncements,
    #[error("There are {MOST_PINS} things pinned there already.")]
    TooManyPins,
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
    #[error(
        "The records could not be brought to this version of Strander, and are as they were: {0}"
    )]
    UpdateFailed(String),
    #[error("The records could not be read or written: {0}")]
    Storage(String),
}

impl From<LocalError> for RecordError {
    fn from(error: LocalError) -> Self {
        match error {
            LocalError::NewerVersion => Self::NewerVersion,
            LocalError::Damaged(place) => Self::Damaged(place),
            LocalError::Io(error) => Self::Storage(error.to_string()),
        }
    }
}
