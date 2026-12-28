//! What an app can do in Strander: each action with its name, the words that tell an AI when to use it, and what it takes.
//!
//! They are one list, so that the helper offers exactly what the open Strander does. Whoever else is to do something here for
//! the person takes the same ones. An action never deletes, and never reaches the settings, a terminal, Git or the text of a
//! code file. What it says of a pull request stays here until the person sends it.

mod arguments;
mod beginning;
mod canvas;
mod code;
mod organizing;
mod place;
mod pull_requests;
mod reading;
mod tickets;
mod trackers;
mod writing;

use std::collections::HashMap;

use schemars::generate::SchemaSettings;
use serde::Serialize;
use serde_json::{Map, Value, json};
use strander_core::github::{GitHub, GitHubError};
use strander_core::records::{ActivityOfPlace, AppName, RecordError, Records};
use strander_core::values::Id;
use ts_rs::TS;

use arguments::{
    AddCriterion, ChangeAnnouncement, ChangeCanvas, ChangeComment, ChangeCriterion, ChangeDocument,
    ChangePage, ChangePlan, ChangeProject, ChangeReminder, ChangeReviewComment, ChangeSprint,
    ChangeTicket, ChangeTracker, CommentOnPullRequest, CommentOnTicket, CreateCanvas,
    CreateDocument, CreateFolder, CreatePage, CreatePlan, CreateProject, CreateReminder,
    CreateScratch, CreateTicket, CreateTracker, DrawDiagram, FinishSprint, LinkRecords,
    ListChanges, ListContents, Move, Nothing, OneChange, PinRecord, PlanSprint, PostAnnouncement,
    PullRequestOfTicket, ReadItem, ReadItems, ReadPullRequestFile, ReadTicket, ReadTracker,
    RenameFolder, Search, SortFolder, TickCriterion,
};
pub(crate) use arguments::{
    AskPerson, ClaimTicket, GivenStatus, ReleaseTicket, ReportStatus, WaitForAnswer,
};
pub(crate) use beginning::begin;
pub(crate) use place::ticket as find_ticket;
pub(crate) use tickets::{claim, is_done, release};

use crate::open::OpenNow;
pub(crate) use writing::{line, text};

/// What every action takes beside its own: which agent of the app it is.
pub(crate) const AGENT: &str = "agent";

/// What an action knows beside what it is given.
#[derive(Clone, Copy)]
pub(crate) struct Around<'a> {
    pub(crate) open: Option<&'a OpenNow>,
    /// Whether the person has something of Personal open, which the app may not use.
    pub(crate) is_kept_back: bool,
    pub(crate) uses_personal: bool,
    /// The app, whichever of its agents it is.
    pub(crate) app: &'a AppName,
    /// Who has which ticket.
    pub(crate) claims: &'a HashMap<Id, AppName>,
    pub(crate) github: &'a GitHub,
}

/// An action as an app is told of it.
#[derive(Debug, Clone)]
pub struct Definition {
    pub name: &'static str,
    pub title: &'static str,
    pub description: &'static str,
    /// The JSON Schema of what it takes.
    pub takes: Map<String, Value>,
    /// Whether it changes nothing.
    pub is_reading: bool,
}

macro_rules! actions {
    ($($action:ident($takes:ty), $name:literal, $title:literal, $reading:literal, $description:literal;)*) => {
        /// What an app asked for, checked.
        #[derive(Debug)]
        pub(crate) enum Action { $($action($takes),)* }

        impl Action {
            /// The action of this name, with what it is given.
            pub(crate) fn parse(name: &str, arguments: Map<String, Value>) -> Result<Self, Refusal> {
                let arguments = Value::Object(arguments);
                match name {
                    $($name => serde_json::from_value(arguments).map(Self::$action),)*
                    _ => return Err(Refusal::new("Strander has no such action. Its version and the one of its helper differ: start the app again.")),
                }
                .map_err(|error| Refusal(format!("Strander cannot read what was given: {error}")))
            }
        }

        /// Every action, in the order in which an app lists them.
        pub fn all() -> Vec<Definition> {
            vec![$(Definition {
                name: $name,
                title: $title,
                description: $description,
                takes: schema::<$takes>(),
                is_reading: $reading,
            },)*]
        }
    };
}

actions! {
    GetContext(Nothing), "get_context", "See what is open", true,
        "Says what the person has open in Strander right now: the project, the plan, document or ticket on screen, and the code: the folder of the codebase on this Mac, its branch and changed files, the open file and the selected lines. Call it whenever the person says \"this\" or \"here\". It can be another project than the one that you work for: list_projects says which that is. Strander only says where the code is: go to that folder and work there with your own tools.";
    ListProjects(Nothing), "list_projects", "List projects", true,
        "Lists every workspace that you may use with its projects, and the folders of their codebases on this Mac. The project that you work for is the one with the folder that you are in, or that yours is a part or a worktree of.";
    ListContents(ListContents), "list_contents", "List what is in a project", true,
        "Lists what a project has: folders, plans, documents, canvases, pages, trackers and the folders of its codebases on this Mac, and what is announced and pinned on its home page. With `workspace` it lists what is in no project of that workspace, and what is announced and pinned on its home page. In Personal, the workspace of the person alone, these are their scratches and reminders too. What is in one folder, or at the top level, stands there by its `place`, the lowest first.";
    Search(Search), "search", "Search", true,
        "Finds projects, plans, documents, canvases, pages, scratches, trackers and tickets by the words in their names and texts, in every workspace that you may use. It finds what has all of the words, so give one or two that would be written there, and not a question.";
    ReadItem(ReadItem), "read_item", "Read a plan or a document", true,
        "Reads a plan, a document, a canvas, a page or a scratch, with its revision, which every change of it has to name.";
    ReadItems(ReadItems), "read_items", "Read several plans or documents", true,
        "Reads several plans, documents, canvases, pages and scratches at once, each as read_item gives it, in the order of `ids`. Use it to learn what a project is about, with the ids of list_contents. What is too much for one answer is in `not_read`: give that as `ids` to go on. One that cannot be read says why.";
    ReadTracker(ReadTracker), "read_tracker", "Read a tracker", true,
        "Reads a tracker: its columns, its sprints and its tickets in the order of the person, with who has taken which. A ticket is a story, a task, a bug, an epic or a subtask, with a name such as PAY-12. With `with_details` each has its description, criteria and comments too. A long answer comes in parts and says how many tickets are left. `as_of` of an answer goes into `changed_since` of a later call, which then has only what changed meanwhile.";
    ReadTicket(ReadTicket), "read_ticket", "Read a ticket", true,
        "Reads a ticket: its description, acceptance criteria, comments, subtasks and what it is linked to.";
    ListChanges(ListChanges), "list_changes", "List what was changed", true,
        "Lists the last changes in a project or a workspace, by the person, by you and by other apps, the last first. Of the person only what they wrote is listed.";
    ReadChange(OneChange), "read_change", "Read what a change did", true,
        "Reads the text before and after a change of a plan, a document, a canvas, a page, a scratch or the words of a ticket. list_changes has the numbers.";
    CreateProject(CreateProject), "create_project", "Create a project", false,
        "Creates a project in a workspace. Look with list_projects first whether there is one for it.";
    ChangeProject(ChangeProject), "change_project", "Change a project", false,
        "Changes the name, the description or the color of a project. list_projects has its revision.";
    CreateFolder(CreateFolder), "create_folder", "Create a folder", false,
        "Creates a folder for plans, documents, canvases and pages, in a project or in a workspace itself.";
    RenameFolder(RenameFolder), "rename_folder", "Rename a folder", false,
        "Gives a folder another name. list_contents has its revision.";
    SortFolder(SortFolder), "sort_folder", "Sort a folder", false,
        "Puts what is in a folder in order by name, once, folders first. The order is the person's own, so do it only when they ask for it.";
    Move(Move), "move", "Move an item or a folder", false,
        "Moves a plan, a document, a canvas, a page or a folder into a folder or to the top level, or to another spot in the order there. It stays in its project. A scratch is in no folder and only changes its spot.";
    CreateReminder(CreateReminder), "create_reminder", "Create a reminder", false,
        "Creates a reminder in Personal: one line for the person alone, with the day it is for and, when it matters, the time. Strander shows it on the home page of Personal from that day on, and notifies the person at its time, or in the morning without one.";
    ChangeReminder(ChangeReminder), "change_reminder", "Change a reminder", false,
        "Changes the text, the day or the time of a reminder, or says whether it is done. list_contents with the id of Personal as `workspace` has them.";
    PostAnnouncement(PostAnnouncement), "post_announcement", "Post an announcement", false,
        "Puts an announcement at the top of the home page of a project, or of a workspace with `workspace`, where it stays in sight until the person deletes it. A page has 6 at most, so post one only when the person asks for it. Personal itself has none.";
    ChangeAnnouncement(ChangeAnnouncement), "change_announcement", "Change an announcement", false,
        "Changes the title or the text of an announcement. list_contents has them, with their revisions.";
    PinRecord(PinRecord), "pin", "Pin something to a home page", false,
        "Pins a plan, a document, a canvas, a page, a scratch or a tracker to the home page of its workspace or of its project, where the person finds it at the top. A page has 12 at most.";
    UnpinRecord(PinRecord), "unpin", "Unpin something from a home page", false,
        "Takes something from a home page that it is pinned to. It stays where it is. list_contents says what is pinned.";
    UndoChange(OneChange), "undo_change", "Undo a change of yours", false,
        "Takes back one change that you made, as long as nobody changed the same since. What you created is gone by it. list_changes has their numbers.";
    CreatePlan(CreatePlan), "create_plan", "Create a plan", false,
        "Creates a plan. A plan always has the same sections: goal, approach, decisions, steps and open questions. Leave out what is not known yet. It can link to a file of the code, as in [Price.java](strander://code/shop/src/Price.java): get_context says what the links of a codebase start with, then comes the path in it, with %20 for a space.";
    ChangePlan(ChangePlan), "change_plan", "Change a plan", false,
        "Changes a plan. Only the sections that are given change, and each one is replaced as a whole. Read the plan first and name its revision.";
    CreateDocument(CreateDocument), "create_document", "Create a document", false,
        "Creates a document of Markdown. For a quick note of the person alone there is create_scratch. It can link to a file of the code, as in [Price.java](strander://code/shop/src/Price.java): get_context says what the links of a codebase start with, then comes the path in it, with %20 for a space.";
    CreateScratch(CreateScratch), "create_scratch", "Create a scratch", false,
        "Creates a scratch: a quick note of the person, in Personal. Nothing else has any.";
    ChangeDocument(ChangeDocument), "change_document", "Change a document or a scratch", false,
        "Changes a document or a scratch. To change a part of it, prefer `replace`, which leaves everything else as it was written. Read it first and name its revision.";
    CreatePage(CreatePage), "create_page", "Create a page", false,
        "Creates a page of HTML, which the person sees as one finished thing, for what a document cannot say: a comparison side by side, a chart drawn as SVG, a report with a layout of its own. It has Strander's typefaces and colors where it says nothing itself. It is sealed: nothing is loaded, so a picture is SVG or a data: address, and code in a <script> runs only once the person presses Run. Prefer create_document for a text that somebody goes on writing. The guide write-documents has the names of the colors and an example.";
    ChangePage(ChangePage), "change_page", "Change a page", false,
        "Changes a page of HTML. To change a part of it, prefer `replace`, which leaves everything else as it was. Read it first with read_item and name its revision.";
    CreateCanvas(CreateCanvas), "create_canvas", "Create a canvas", false,
        "Creates a canvas: a board with cards, sheets of paper, groups, shapes of a diagram and lines between them. Give it a diagram in Mermaid to begin with, or fill it with change_canvas.";
    DrawDiagram(DrawDiagram), "draw_diagram", "Draw a diagram", false,
        "Draws a diagram from Mermaid on a canvas, beside what is there. It becomes shapes and lines that the person can move and go on with. Strander reads flowchart, classDiagram, erDiagram, stateDiagram-v2 and sequenceDiagram, and leaves out colors and styles. Read the canvas first and name its revision.";
    ChangeCanvas(ChangeCanvas), "change_canvas", "Change a canvas", false,
        "Changes a canvas: adds cards, sheets of paper, groups, shapes and lines, and changes or takes away what is there. All of it is done at once, or nothing. Say what belongs together and leave sizes and places to Strander, which puts new things beside what they are joined to. Read the canvas first and name its revision.";
    CreateTracker(CreateTracker), "create_tracker", "Create a tracker", false,
        "Creates a tracker in a project: a board with tickets in columns, or one with a backlog and sprints too. Look with list_contents first whether the project has one that fits.";
    ChangeTracker(ChangeTracker), "change_tracker", "Change a tracker", false,
        "Changes what a tracker and its columns are called, and turns sprints on or off, by which nothing is lost. Its key and the number of its columns stay. Read the tracker first and name its revision.";
    PlanSprint(PlanSprint), "plan_sprint", "Plan a sprint", false,
        "Adds the next sprint to a tracker that uses sprints. change_ticket puts tickets into it.";
    ChangeSprint(ChangeSprint), "change_sprint", "Change or start a sprint", false,
        "Changes the goal and the days of a sprint, or starts it. Only one runs at a time, and finish_sprint ends it. Start one only when the person asks for it. Read the tracker first and name the revision of the sprint.";
    FinishSprint(FinishSprint), "finish_sprint", "Finish a sprint", false,
        "Finishes the running sprint. What is not done goes to the backlog, or into the planned sprint that you name. Do it only when the person asks for it, and say what was not done.";
    CreateTicket(CreateTicket), "create_ticket", "Create a ticket", false,
        "Creates a ticket in a tracker. The person sees it on their board.";
    ChangeTicket(ChangeTicket), "change_ticket", "Change or move a ticket", false,
        "Changes a ticket: its title and description, the column it is in, and its other properties. Only what is given changes.";
    ClaimTicket(ClaimTicket), "claim_ticket", "Take a ticket", false,
        "Takes a ticket for you to work on, and moves it to the first column that means doing. It is refused when another agent has it, when it is done, or when it is under way already, so whoever gets it is the only one. You have it until it is done, you give it back or your connection ends. Use it before you work on a ticket, always when several agents work on one tracker.";
    ReleaseTicket(ReleaseTicket), "release_ticket", "Give a ticket back", false,
        "Gives a ticket back that you or another agent of your app took, for somebody else to take, and moves it to the first column that means to do. Say in a comment before how far it is.";
    CommentOnTicket(CommentOnTicket), "comment_on_ticket", "Comment on a ticket", false,
        "Adds a comment to a ticket, under your name.";
    ChangeComment(ChangeComment), "change_comment", "Change a comment of yours", false,
        "Changes the text of a comment that you wrote. Those of others stay as they are.";
    AddCriterion(AddCriterion), "add_criterion", "Add an acceptance criterion", false,
        "Adds an acceptance criterion to a ticket: something that has to be true before it is done.";
    TickCriterion(TickCriterion), "tick_criterion", "Tick an acceptance criterion", false,
        "Says whether an acceptance criterion of a ticket is met. Tick one only when you checked it.";
    ChangeCriterion(ChangeCriterion), "change_criterion", "Reword an acceptance criterion", false,
        "Changes the words of an acceptance criterion. Whether it is met stays.";
    ReadPullRequest(Nothing), "read_pull_request", "Read the open pull request", true,
        "Reads the pull request that the person has open in Strander: what it says of itself, its checks, what others said, the files that it changes, and the review of the person that is not sent yet. Strander reaches no other pull request.";
    ReadPullRequestFile(ReadPullRequestFile), "read_pull_request_file", "Read what a pull request changes in a file", true,
        "Reads what the open pull request changes in one file. Each line has its number before the change and after it, by which comment_on_pull_request names it. read_pull_request lists the files.";
    CommentOnPullRequest(CommentOnPullRequest), "comment_on_pull_request", "Draft comments of a review", false,
        "Writes comments on lines of the open pull request into the review of the person in Strander. Nobody else sees them: the person reads them, changes them and sends them to GitHub in their own name, or deletes them. You cannot send them. So write what is worth their time, as they would say it. All of them are added, or none.";
    ChangeReviewComment(ChangeReviewComment), "change_review_comment", "Change a drafted comment of yours", false,
        "Changes the text of a comment that you wrote into the review of the person and that is not sent yet. To take one back, use undo_change.";
    UnlinkRecords(LinkRecords), "unlink", "Take a link away", false,
        "Takes away the link between two things. Both stay.";
    LinkPullRequest(PullRequestOfTicket), "link_pull_request", "Link a ticket to a pull request", false,
        "Links a ticket to a pull request on GitHub, so that its card shows the person what became of it: open, a draft, merged or closed, and its checks. It works for a repository that the person let Strander read. Nothing is written on GitHub, and Strander does not check that the pull request is there. Link the one that you opened for the ticket.";
    UnlinkPullRequest(PullRequestOfTicket), "unlink_pull_request", "Take the link to a pull request away", false,
        "Takes away the link between a ticket and a pull request. read_ticket has them. Nothing changes on GitHub.";
    LinkRecords(LinkRecords), "link", "Link two things", false,
        "Links two plans, documents, canvases or pages of one project, or one of them with a ticket.";
    ReportStatus(ReportStatus), "report_status", "Say what you are doing", false,
        "Shows the person in Strander what you are doing. Say \"working\" with what you work on when you start or turn to something else, and \"finished\" with a short summary when the work is done. The person may not look at your own window, so always say when you finished.";
    AskPerson(AskPerson), "ask_person", "Ask the person", false,
        "Asks the person a question in Strander and waits for the answer. Use it when you cannot go on without them, and offer choices where you can. If the answer says that there is none yet, call wait_for_answer.";
    WaitForAnswer(WaitForAnswer), "wait_for_answer", "Wait for an answer", true,
        "Waits for the answer to a question that ask_person asked.";
}

/// Where something was done, for the person to follow.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WorkPlace {
    #[ts(type = "string")]
    pub workspace_id: Id,
    /// Nothing for the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    pub place: ActivityOfPlace,
}

/// What an action gives back.
#[derive(Debug)]
pub(crate) struct Done {
    pub(crate) value: Value,
    /// What it changed.
    pub(crate) about: Option<WorkPlace>,
    /// Whether it changed anything. What it changed can be gone after it.
    pub(crate) is_change: bool,
    /// The tickets that are done by it, which nobody has to hold any more.
    pub(crate) finished: Vec<Id>,
}

impl Done {
    fn read(value: Value) -> Self {
        Self {
            value,
            about: None,
            is_change: false,
            finished: Vec::new(),
        }
    }

    fn at(value: Value, about: WorkPlace) -> Self {
        Self {
            value,
            about: Some(about),
            is_change: true,
            finished: Vec::new(),
        }
    }

    fn gone(value: Value) -> Self {
        Self {
            value,
            about: None,
            is_change: true,
            finished: Vec::new(),
        }
    }
}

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
            | RecordError::AnnouncementChanged
            | RecordError::CommentChanged
            | RecordError::TicketChanged
            | RecordError::TrackerChanged
            | RecordError::SprintChanged
            | RecordError::ReviewCommentChanged => {
                " Somebody changed it meanwhile. Read it again, and make your change on what it says now."
            }
            RecordError::Damaged(_) | RecordError::Storage(_) | RecordError::UpdateFailed(_) => {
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

/// Does what an app asked for. The three that are about the person themselves are done by [`Agents`](crate::Agents).
pub(crate) async fn run(
    records: &Records,
    around: &Around<'_>,
    action: Action,
) -> Result<Done, Refusal> {
    let Around {
        open,
        app,
        claims,
        github,
        uses_personal,
        ..
    } = *around;
    match action {
        Action::GetContext(Nothing {}) => reading::context(records, around).await,
        Action::ListProjects(Nothing {}) => reading::projects(records, uses_personal).await,
        Action::ListContents(takes) => reading::contents(records, takes).await,
        Action::Search(takes) => reading::search(records, takes).await,
        Action::ReadItem(takes) => reading::item(records, takes).await,
        Action::ReadItems(takes) => reading::items(records, takes).await,
        Action::ReadTracker(takes) => tickets::read_tracker(records, claims, takes).await,
        Action::ReadTicket(takes) => tickets::read(records, open, claims, takes).await,
        Action::ListChanges(takes) => organizing::changes(records, takes).await,
        Action::ReadChange(takes) => organizing::read_change(records, takes).await,
        Action::CreateProject(takes) => organizing::create_project(records, takes).await,
        Action::ChangeProject(takes) => organizing::change_project(records, takes).await,
        Action::CreateFolder(takes) => organizing::create_folder(records, takes).await,
        Action::RenameFolder(takes) => organizing::rename_folder(records, takes).await,
        Action::SortFolder(takes) => organizing::sort_folder(records, takes).await,
        Action::Move(takes) => organizing::move_record(records, takes).await,
        Action::CreateReminder(takes) => organizing::create_reminder(records, takes).await,
        Action::ChangeReminder(takes) => organizing::change_reminder(records, takes).await,
        Action::PostAnnouncement(takes) => organizing::post_announcement(records, takes).await,
        Action::ChangeAnnouncement(takes) => organizing::change_announcement(records, takes).await,
        Action::PinRecord(takes) => organizing::pin(records, takes, true).await,
        Action::UnpinRecord(takes) => organizing::pin(records, takes, false).await,
        Action::UndoChange(takes) => organizing::undo(records, app, takes).await,
        Action::ChangeComment(takes) => tickets::change_comment(records, open, app, takes).await,
        Action::ChangeCriterion(takes) => tickets::change_criterion(records, open, takes).await,
        Action::UnlinkRecords(takes) => writing::link(records, open, takes, false).await,
        Action::FinishSprint(takes) => trackers::finish_sprint(records, takes).await,
        Action::CreatePlan(takes) => writing::create_plan(records, takes).await,
        Action::ChangePlan(takes) => writing::change_plan(records, takes).await,
        Action::CreateDocument(takes) => writing::create_document(records, takes).await,
        Action::CreatePage(takes) => writing::create_page(records, takes).await,
        Action::ChangePage(takes) => writing::change_page(records, takes).await,
        Action::CreateScratch(takes) => writing::create_scratch(records, takes).await,
        Action::ChangeDocument(takes) => writing::change_document(records, takes).await,
        Action::CreateCanvas(takes) => canvas::create(records, takes).await,
        Action::DrawDiagram(takes) => canvas::draw(records, takes).await,
        Action::ChangeCanvas(takes) => canvas::change(records, takes).await,
        Action::CreateTracker(takes) => trackers::create(records, takes).await,
        Action::ChangeTracker(takes) => trackers::change(records, takes).await,
        Action::PlanSprint(takes) => trackers::plan_sprint(records, takes).await,
        Action::ChangeSprint(takes) => trackers::change_sprint(records, takes).await,
        Action::CreateTicket(takes) => tickets::create(records, takes).await,
        Action::ChangeTicket(takes) => tickets::change(records, open, takes).await,
        Action::CommentOnTicket(takes) => tickets::comment(records, open, takes).await,
        Action::AddCriterion(takes) => tickets::add_criterion(records, open, takes).await,
        Action::TickCriterion(takes) => tickets::tick_criterion(records, open, takes).await,
        Action::ReadPullRequest(Nothing {}) => pull_requests::read(records, github, open).await,
        Action::ReadPullRequestFile(takes) => {
            pull_requests::read_file(records, github, open, takes).await
        }
        Action::CommentOnPullRequest(takes) => {
            pull_requests::comment(records, github, open, takes).await
        }
        Action::ChangeReviewComment(takes) => {
            pull_requests::change_comment(records, open, app, takes).await
        }
        Action::LinkPullRequest(takes) => pull_requests::link(records, open, takes).await,
        Action::UnlinkPullRequest(takes) => pull_requests::unlink(records, open, takes).await,
        Action::LinkRecords(takes) => writing::link(records, open, takes, true).await,
        Action::ReportStatus(_)
        | Action::AskPerson(_)
        | Action::WaitForAnswer(_)
        | Action::ClaimTicket(_)
        | Action::ReleaseTicket(_) => Err(Refusal::new("This needs a connection.")),
    }
}

/// Where the record of `reference` is, an id or the name of a ticket, for the person to follow.
pub(crate) async fn find_place(
    records: &Records,
    open: Option<&OpenNow>,
    reference: &str,
) -> Result<WorkPlace, Refusal> {
    match place::record(records, open, reference).await? {
        place::Record::Item(at) => {
            let item = (records.read_item(at.workspace, at.project, at.id)).await?;
            Ok(writing::place_of(at.workspace, &item))
        }
        place::Record::Ticket(at, id) => {
            let ticket = records.read_ticket(at, id).await?;
            let board = records.read_board(at).await?;
            Ok(tickets::place_of(at, &board.tracker, &ticket.summary))
        }
    }
}

fn schema<T: schemars::JsonSchema>() -> Map<String, Value> {
    let settings =
        SchemaSettings::draft2020_12().with(|settings| settings.inline_subschemas = true);
    let schema = settings.into_generator().into_root_schema_for::<T>();
    let mut schema = match schema.to_value() {
        Value::Object(schema) => schema,
        _ => Map::new(),
    };
    schema.remove("$schema");
    schema.remove("title");
    // Some apps take no action without this, also where there is nothing to give.
    let properties = schema.entry("properties").or_insert_with(|| json!({}));
    properties[AGENT] = json!({
        "type": "string",
        "description": "Your own name when several agents of one app work here at once, such as Tester: always the same one, in at most 40 characters. What you do is shown under it.",
    });
    schema
}

#[cfg(test)]
mod tests {
    use std::collections::HashSet;

    use super::*;

    #[test]
    fn should_describe_each_action_so_that_an_app_can_use_it() {
        let all = all();
        let names: HashSet<_> = all.iter().map(|action| action.name).collect();

        assert_eq!(names.len(), all.len());
        for action in all {
            assert_eq!(action.takes["type"], "object", "{}", action.name);
            assert_eq!(
                action.takes["additionalProperties"], false,
                "{}",
                action.name
            );
            for (field, says) in action.takes["properties"].as_object().unwrap() {
                assert!(says["description"].is_string(), "{} {field}", action.name);
            }
        }
    }

    #[test]
    fn should_offer_nothing_that_deletes_or_starts_something() {
        for action in all() {
            for word in [
                "delete", "remove", "terminal", "commit", "push", "run", "setting",
            ] {
                assert!(
                    !action.name.split('_').any(|part| part == word),
                    "{}",
                    action.name
                );
            }
        }
    }

    #[test]
    fn should_refuse_a_field_that_an_action_does_not_have() {
        let given = |value: Value| value.as_object().unwrap().clone();

        assert!(Action::parse("read_item", given(json!({"id": "one"}))).is_ok());
        assert!(Action::parse("read_item", given(json!({"id": "one", "path": "/etc"}))).is_err());
        assert!(Action::parse("read_item", Map::new()).is_err());
        assert!(Action::parse("delete_item", given(json!({"id": "one"}))).is_err());
    }
}
