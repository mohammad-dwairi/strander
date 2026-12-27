//! What an app can do in Strander: each action with its name, the words that tell an AI when to use it, and what it takes.
//!
//! They are one list, so that the helper offers exactly what the open Strander does. Whoever else is to do something here for
//! the person takes the same ones. An action never deletes, and never reaches the settings, a terminal, Git or the text of a
//! code file.

mod arguments;
mod code;
mod place;
mod reading;
mod tickets;
mod writing;

use schemars::generate::SchemaSettings;
use serde::Serialize;
use serde_json::{Map, Value, json};
use strander_core::records::{ActivityOfPlace, RecordError, Records};
use strander_core::values::Id;
use ts_rs::TS;

use arguments::{
    AddCriterion, ChangeDocument, ChangePlan, ChangeTicket, CommentOnTicket, CreateDocument,
    CreatePlan, CreateScratch, CreateTicket, LinkRecords, ListContents, Nothing, ReadItem,
    ReadTicket, ReadTracker, Search, TickCriterion,
};
pub(crate) use arguments::{AskPerson, GivenStatus, ReportStatus, WaitForAnswer};

use crate::open::OpenNow;
pub(crate) use writing::{line, text};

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
        "Says what the person has open in Strander right now: the project, the plan, document or ticket on screen, and the code: the folder of the codebase on this Mac, its branch and changed files, the open file and the selected lines. Call it first, and whenever the person says \"this\" or \"here\". Strander only says where the code is: go to that folder and work there with your own tools.";
    ListProjects(Nothing), "list_projects", "List projects", true,
        "Lists every workspace with its projects.";
    ListContents(ListContents), "list_contents", "List what is in a project", true,
        "Lists what a project has: folders, plans, documents, canvases, trackers and the folders of its codebases on this Mac. With `workspace` it lists the personal space of the person there: their plans, documents, canvases, scratches and reminders, which are in no project.";
    Search(Search), "search", "Search", true,
        "Finds projects, plans, documents, scratches and tickets by the words in their names and texts, in every workspace.";
    ReadItem(ReadItem), "read_item", "Read a plan or a document", true,
        "Reads a plan, a document, a canvas or a scratch, with its revision, which every change of it has to name.";
    ReadTracker(ReadTracker), "read_tracker", "Read a tracker", true,
        "Reads a tracker: its columns, its sprints and its tickets in the order of the person. A ticket is a story, a task, a bug, an epic or a subtask, with a name such as PAY-12.";
    ReadTicket(ReadTicket), "read_ticket", "Read a ticket", true,
        "Reads a ticket: its description, acceptance criteria, comments, subtasks and what it is linked to.";
    CreatePlan(CreatePlan), "create_plan", "Create a plan", false,
        "Creates a plan. A plan always has the same sections: goal, approach, decisions, steps and open questions. Leave out what is not known yet.";
    ChangePlan(ChangePlan), "change_plan", "Change a plan", false,
        "Changes a plan. Only the sections that are given change, and each one is replaced as a whole. Read the plan first and name its revision.";
    CreateDocument(CreateDocument), "create_document", "Create a document", false,
        "Creates a document of Markdown. For a quick note of the person alone there is create_scratch.";
    CreateScratch(CreateScratch), "create_scratch", "Create a scratch", false,
        "Creates a scratch: a quick note in the personal space of the person. A project has none.";
    ChangeDocument(ChangeDocument), "change_document", "Change a document or a scratch", false,
        "Changes a document or a scratch. To change a part of it, prefer `replace`, which leaves everything else as it was written. Read it first and name its revision.";
    CreateTicket(CreateTicket), "create_ticket", "Create a ticket", false,
        "Creates a ticket in a tracker. The person sees it on their board.";
    ChangeTicket(ChangeTicket), "change_ticket", "Change or move a ticket", false,
        "Changes a ticket: its title and description, the column it is in, and its other properties. Only what is given changes.";
    CommentOnTicket(CommentOnTicket), "comment_on_ticket", "Comment on a ticket", false,
        "Adds a comment to a ticket, under your name.";
    AddCriterion(AddCriterion), "add_criterion", "Add an acceptance criterion", false,
        "Adds an acceptance criterion to a ticket: something that has to be true before it is done.";
    TickCriterion(TickCriterion), "tick_criterion", "Tick an acceptance criterion", false,
        "Says whether an acceptance criterion of a ticket is met. Tick one only when you checked it.";
    LinkRecords(LinkRecords), "link", "Link two things", false,
        "Links two plans, documents or canvases of one project, or one of them with a ticket.";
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
}

impl Done {
    fn read(value: Value) -> Self {
        Self { value, about: None }
    }

    fn at(value: Value, about: WorkPlace) -> Self {
        let about = Some(about);
        Self { value, about }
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
            RecordError::ItemChanged | RecordError::TicketChanged => {
                " Somebody wrote in it meanwhile. Read it again, and make your change on what it says now."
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

/// Does what an app asked for. The three that are about the person themselves are done by [`Agents`](crate::Agents).
pub(crate) async fn run(
    records: &Records,
    open: Option<&OpenNow>,
    action: Action,
) -> Result<Done, Refusal> {
    match action {
        Action::GetContext(Nothing {}) => reading::context(records, open).await,
        Action::ListProjects(Nothing {}) => reading::projects(records).await,
        Action::ListContents(takes) => reading::contents(records, takes).await,
        Action::Search(takes) => reading::search(records, takes).await,
        Action::ReadItem(takes) => reading::item(records, takes).await,
        Action::ReadTracker(takes) => tickets::read_tracker(records, takes).await,
        Action::ReadTicket(takes) => tickets::read(records, open, takes).await,
        Action::CreatePlan(takes) => writing::create_plan(records, takes).await,
        Action::ChangePlan(takes) => writing::change_plan(records, takes).await,
        Action::CreateDocument(takes) => writing::create_document(records, takes).await,
        Action::CreateScratch(takes) => writing::create_scratch(records, takes).await,
        Action::ChangeDocument(takes) => writing::change_document(records, takes).await,
        Action::CreateTicket(takes) => tickets::create(records, takes).await,
        Action::ChangeTicket(takes) => tickets::change(records, open, takes).await,
        Action::CommentOnTicket(takes) => tickets::comment(records, open, takes).await,
        Action::AddCriterion(takes) => tickets::add_criterion(records, open, takes).await,
        Action::TickCriterion(takes) => tickets::tick_criterion(records, open, takes).await,
        Action::LinkRecords(takes) => writing::link(records, open, takes).await,
        Action::ReportStatus(_) | Action::AskPerson(_) | Action::WaitForAnswer(_) => {
            Err(Refusal::new("This needs a connection."))
        }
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
    schema.entry("properties").or_insert_with(|| json!({}));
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
