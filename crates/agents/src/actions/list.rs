//! Every action, with the words that an AI reads of it.

use schemars::Schema;
use schemars::generate::SchemaSettings;
use schemars::transform::RecursiveTransform;
use serde_json::{Map, Value, json};

use super::changes::{ListChanges, OneChange};
use super::contents::ListContents;
use super::folders::{CreateFolder, Move, RenameFolder, SortFolder};
use super::given::Nothing;
use super::home::pinned_notes::{ChangePinnedNote, PinNote};
use super::home::pins::PinRecord;
use super::home::reminders::{ChangeReminder, CreateReminder};
use super::items::canvases::{ChangeCanvas, CreateCanvas, DrawDiagram};
use super::items::documents::{ChangeDocument, CreateDocument, CreateScratch};
use super::items::linking::LinkRecords;
use super::items::pages::{ChangePage, CreatePage};
use super::items::reading::{ReadItem, ReadItems};
use super::items::tours::{ChangeTour, CreateTour};
use super::person::{AskPerson, ReportStatus, WaitForAnswer};
use super::projects::{ChangeProject, CreateProject};
use super::pull_requests::ReadPullRequestFile;
use super::pull_requests::commenting::{ChangeReviewComment, CommentOnPullRequest};
use super::pull_requests::linking::PullRequestOfTicket;
use super::questions::{AddQuestion, ChangeQuestion, ListQuestions, ReadQuestion, SuggestAnswer};
use super::refusal::Refusal;
use super::search::Search;
use super::tickets::comments::{ChangeComment, CommentOnTicket};
use super::tickets::criteria::{AddCriterion, ChangeCriterion, TickCriterion};
use super::tickets::{
    ChangeTicket, ClaimTicket, CreateTicket, ReadTicket, ReadTracker, ReleaseTicket,
};
use super::trackers::sprints::{ChangeSprint, FinishSprint, PlanSprint};
use super::trackers::{ChangeTracker, CreateTracker};

/// What every action takes beside its own: which agent of the app it is.
pub(crate) const AGENT: &str = "agent";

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
        "Says what the person has open in Strander right now, in the window that they used last: the project, the document or ticket on screen, and the code: the folder of the codebase on this Mac, its branch and changed files, the open file and the selected lines. Call it whenever the person says \"this\" or \"here\", also when you did before, because they move on. It can be unrelated to what they ask, or of another project than the one that you work for: list_projects says which that is. What their other windows show is named in `other_windows`. Strander only says where the code is: go to that folder and work there with your own tools.";
    ListProjects(Nothing), "list_projects", "List projects", true,
        "Lists every workspace that you may use with its projects, and the folders of their codebases on this Mac. The project that you work for is the one with the folder that you are in, or that yours is a part or a worktree of.";
    ListContents(ListContents), "list_contents", "List what is in a project", true,
        "Lists what a project has: folders, documents, canvases, pages, tours, trackers and the folders of its codebases on this Mac, and the notes and what else is pinned on its home page. With `workspace` it lists what is in no project of that workspace, and the notes and what else is pinned on its home page. In Personal, the workspace of the person alone, these are their scratches and reminders too. What is in one folder, or at the top level, stands there by its `place`, the lowest first.";
    Search(Search), "search", "Search", true,
        "Finds projects, documents, canvases, pages, tours, scratches, trackers and tickets by the words in their names and texts, in every workspace that you may use. It finds what has all of the words, so give one or two that would be written there, and not a question.";
    ReadItem(ReadItem), "read_item", "Read a document", true,
        "Reads a document, a canvas, a page, a tour or a scratch, with its revision, which every change of it has to name.";
    ReadItems(ReadItems), "read_items", "Read several documents", true,
        "Reads several documents, canvases, pages, tours and scratches at once, each as read_item gives it, in the order of `ids`. Use it to learn what a project is about, with the ids of list_contents. What is too much for one answer is in `not_read`: give that as `ids` to go on. One that cannot be read says why.";
    ReadTracker(ReadTracker), "read_tracker", "Read a tracker", true,
        "Reads a tracker: its columns, its sprints and its tickets in the order of the person, with who has taken which. A ticket is a story, a task, a bug, an epic or a subtask, with a name such as PAY-12. With `with_details` each has its description, criteria and comments too. A long answer comes in parts and says how many tickets are left. `as_of` of an answer goes into `changed_since` of a later call, which then has only what changed meanwhile.";
    ReadTicket(ReadTicket), "read_ticket", "Read a ticket", true,
        "Reads a ticket: its description, acceptance criteria, comments, subtasks, what it is linked to and the questions that it waits for. Do not begin while one of these is open.";
    ListQuestions(ListQuestions), "list_questions", "List questions", true,
        "Lists the questions of a project: what is still open, with what was suggested, and what the person decided, with the reason. Go by what is decided. Look here before you ask something or decide it yourself.";
    ReadQuestion(ReadQuestion), "read_question", "Read a question", true,
        "Reads a question: what one has to know to answer it, the answers to choose from, the tickets that wait for it, and what was decided before it was opened again.";
    ListChanges(ListChanges), "list_changes", "List what was changed", true,
        "Lists the last changes in a project or a workspace, by the person, by you and by other apps, the last first. Of the person only what they wrote is listed.";
    ReadChange(OneChange), "read_change", "Read what a change did", true,
        "Reads the text before and after a change of a document, a canvas, a page, a tour, a scratch or the words of a ticket. list_changes has the numbers.";
    CreateProject(CreateProject), "create_project", "Create a project", false,
        "Creates a project in a workspace. Look with list_projects first whether there is one for it.";
    ChangeProject(ChangeProject), "change_project", "Change a project", false,
        "Changes the name, the description or the color of a project. list_projects has its revision.";
    CreateFolder(CreateFolder), "create_folder", "Create a folder", false,
        "Creates a folder for documents, canvases, pages and tours, in a project or in a workspace itself.";
    RenameFolder(RenameFolder), "rename_folder", "Rename a folder", false,
        "Gives a folder another name. list_contents has its revision.";
    SortFolder(SortFolder), "sort_folder", "Sort a folder", false,
        "Puts what is in a folder in order by name, once, folders first. The order is the person's own, so do it only when they ask for it.";
    Move(Move), "move", "Move an item or a folder", false,
        "Moves a document, a canvas, a page, a tour or a folder into a folder or to the top level, or to another spot in the order there. It stays in its project. A scratch is in no folder and only changes its spot.";
    CreateReminder(CreateReminder), "create_reminder", "Create a reminder", false,
        "Creates a reminder in Personal: one line for the person alone, with the day it is for and, when it matters, the time. Strander shows it on the home page of Personal from that day on, and notifies the person at its time, or in the morning without one.";
    ChangeReminder(ChangeReminder), "change_reminder", "Change a reminder", false,
        "Changes the text, the day or the time of a reminder, or says whether it is done. list_contents with the id of Personal as `workspace` has them.";
    PinNote(PinNote), "pin_note", "Pin a note to a home page", false,
        "Puts a short note at the top of the home page of a project, or of a workspace with `workspace`, where it stays in sight until the person deletes it. A page has 6 at most, so pin one only when the person asks for it.";
    ChangePinnedNote(ChangePinnedNote), "change_pinned_note", "Change a pinned note", false,
        "Changes the title or the text of a pinned note. list_contents has them, with their revisions.";
    PinRecord(PinRecord), "pin", "Pin something to a home page", false,
        "Pins a document, a canvas, a page, a tour, a scratch or a tracker to the home page of its workspace or of its project, where the person finds it at the top. A page has 12 at most.";
    UnpinRecord(PinRecord), "unpin", "Unpin something from a home page", false,
        "Takes something from a home page that it is pinned to. It stays where it is. list_contents says what is pinned.";
    UndoChange(OneChange), "undo_change", "Undo a change of yours", false,
        "Takes back one change that you made, as long as nobody changed the same since. What you created is gone by it. list_changes has their numbers.";
    AddQuestion(AddQuestion), "add_question", "Add a question to a project", false,
        "Adds something that is still open to the questions of a project, for the person to decide when they come to it. Use it for what can wait and is hard to change later, instead of guessing, and go on with what does not depend on it. When you cannot go on at all, use ask_person. Look with list_questions first whether it is there. Offer answers to choose from, and suggest one with your reason.";
    ChangeQuestion(ChangeQuestion), "change_question", "Change a question", false,
        "Changes what is asked, what one has to know for it, its labels, the answers to choose from or the tickets that wait. Of a question that is decided only the labels change. Read it first and name its revision.";
    SuggestAnswer(SuggestAnswer), "suggest_answer", "Suggest an answer to a question", false,
        "Suggests an answer to an open question, with your reason, in the place of the one that was suggested before. Only the person decides. Read it first and name its revision.";
    CreateDocument(CreateDocument), "create_document", "Create a document", false,
        "Creates a document of Markdown, such as a plan, a decision or the notes of a meeting. For a quick note of the person alone there is create_scratch. It can link to a file of the code, as in [Price.java](strander://code/shop/src/Price.java): get_context says what the links of a codebase start with, then comes the path in it, with %20 for a space.";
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
    CreateTour(CreateTour), "create_tour", "Create a tour of the code", false,
        "Creates a tour: the person reads code step by step, in the order that you choose, each step beside the lines that it explains, with Previous and Next. Use it when they ask how a feature works, where to start in a codebase or to be walked through code or a pull request, which is `pull_request`. You name files and lines, and Strander shows them as they are: never paste code. It says when lines changed since. Read the guide write-documents first.";
    ChangeTour(ChangeTour), "change_tour", "Change a tour of the code", false,
        "Changes a tour. `change_steps` changes some steps and leaves the others as they were, which is what it takes when the code changed: read each step's file again since its commit, correct what is not true any more, and give the lines as they are now. Read the tour first with read_item and name its revision.";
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
        "Links two documents, canvases, pages or tours of one project, or one of them with a ticket.";
    ReportStatus(ReportStatus), "report_status", "Say what you are doing", false,
        "Shows the person in Strander what you are doing. Say \"working\" with what you work on when you start or turn to something else, and \"finished\" with a short summary when the work is done. The person may not look at your own window, so always say when you finished.";
    AskPerson(AskPerson), "ask_person", "Ask the person", false,
        "Asks the person a question in Strander and waits for the answer. Use it when you cannot go on without them, and offer choices where you can. What can wait goes into the questions of the project with add_question. If the answer says that there is none yet, call wait_for_answer.";
    WaitForAnswer(WaitForAnswer), "wait_for_answer", "Wait for an answer", true,
        "Waits for the answer to a question that ask_person asked.";
}

/// Whether an action can be read from what it is given, or why not. What it says is only checked when it is done.
///
/// # Errors
///
/// Fails with the words for an AI when it cannot.
pub fn check(name: &str, mut arguments: Map<String, Value>) -> Result<(), String> {
    arguments.remove(AGENT);
    Action::parse(name, arguments)
        .map(drop)
        .map_err(|refusal| refusal.0)
}

fn schema<T: schemars::JsonSchema>() -> Map<String, Value> {
    let settings = SchemaSettings::draft2020_12()
        .with(|settings| settings.inline_subschemas = true)
        .with_transform(RecursiveTransform(leave_out_what_says_nothing));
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
        "description": "Your own name when several agents of one app work here at once, such as Tester: always the same one, in at most 40 characters.",
    });
    schema
}

/// Takes out what tells an AI nothing. That a field can be left out is said by `required`, and a number has its real limits
/// in `minimum` and `maximum`.
fn leave_out_what_says_nothing(schema: &mut Schema) {
    if schema.get("default").is_some_and(Value::is_null) {
        schema.remove("default");
    }
    if let Some(Value::Array(values)) = schema.get_mut("enum") {
        values.retain(|value| !value.is_null());
    }
    if let Some(kind) = schema.get_mut("type")
        && let Value::Array(kinds) = kind
    {
        kinds.retain(|kind| kind != "null");
        if let [only] = kinds.as_slice() {
            *kind = only.clone();
        }
    }
    if matches!(schema.get("type"), Some(kind) if kind == "integer" || kind == "number") {
        schema.remove("format");
    }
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
    fn should_say_nowhere_that_a_field_can_be_null() {
        fn has_null(value: &Value) -> bool {
            match value {
                Value::Null => true,
                Value::String(text) => text == "null",
                Value::Array(values) => values.iter().any(has_null),
                Value::Object(fields) => fields.values().any(has_null),
                Value::Bool(_) | Value::Number(_) => false,
            }
        }

        for action in all() {
            assert!(!has_null(&Value::Object(action.takes)), "{}", action.name);
        }
    }

    #[test]
    fn should_still_say_the_real_limits_and_choices_of_a_field() {
        let all = all();
        let field = |name: &str, field: &str| {
            let action = all.iter().find(|action| action.name == name).unwrap();
            action.takes["properties"][field].clone()
        };

        let number = field("link_pull_request", "number");
        assert_eq!(number["type"], "integer");
        assert_eq!(number["minimum"], 1);
        assert_eq!(number["maximum"], i32::MAX);
        let priority = field("create_ticket", "priority");
        assert_eq!(priority["type"], "string");
        assert_eq!(priority["enum"], json!(["urgent", "high", "medium", "low"]));
    }

    /// An app reads the schemas of all actions at the start of every session, and pays for each character. Raise this only
    /// for what an AI needs to know.
    #[test]
    fn should_keep_all_schemas_together_short() {
        let length: usize = (all().iter())
            .map(|action| {
                serde_json::to_string(&action.takes)
                    .unwrap()
                    .chars()
                    .count()
            })
            .sum();

        assert!(length <= 53_000, "{length} characters");
    }

    #[test]
    fn should_take_an_optional_field_that_is_null_or_left_out() {
        let calls = [
            ("list_contents", json!({})),
            ("list_questions", json!({"project": "one"})),
            (
                "create_ticket",
                json!({"tracker": "one", "kind": "task", "title": "Pay"}),
            ),
            (
                "change_canvas",
                json!({"id": "one", "revision": 1, "add_parts": [{"key": "api", "kind": "card"}]}),
            ),
        ];

        let all = all();
        for (name, left_out) in calls {
            let left_out = left_out.as_object().unwrap().clone();
            let action = all.iter().find(|action| action.name == name).unwrap();
            let mut with_null = left_out.clone();
            for field in action.takes["properties"].as_object().unwrap().keys() {
                if field != AGENT && !with_null.contains_key(field) {
                    with_null.insert(field.clone(), Value::Null);
                }
            }

            assert!(with_null.len() > left_out.len(), "{name}");
            let left_out = Action::parse(name, left_out).unwrap();
            let with_null = Action::parse(name, with_null).unwrap();
            assert_eq!(format!("{with_null:?}"), format!("{left_out:?}"));
        }
        let color = json!({"id": "one", "revision": 1, "add_lines": [{"from": "a", "to": "b", "color": null}]});
        assert!(Action::parse("change_canvas", color.as_object().unwrap().clone()).is_ok());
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
