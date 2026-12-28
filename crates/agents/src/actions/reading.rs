use serde_json::{Value, json};
use strander_core::records::{
    Content, Found, FoundKind, Item, Records, Screens, TrackerSummary, Whereabouts, Workspace,
};
use strander_core::values::{Id, Line};
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

use super::arguments::{ListContents, ReadItem, ReadItems, Search};
use super::place::{self, KEPT_BACK, Place};
use super::{Around, Done, Refusal, canvas, code, organizing};
use crate::open::OpenNow;

/// The most items of an answer. An app cuts one that is too long, wherever that is.
const MOST_ITEMS: usize = 200;
const MOST_FOUND: usize = 30;
/// The most items that are read at once, and how long they get before the answer stops, in bytes. With the ids of the others it
/// stays below the 50,000 characters of which Claude Code makes a file. One item that is longer comes whole, alone.
const MOST_READ: usize = 100;
const LONGEST_READ: usize = 44_000;

pub(super) async fn context(records: &Records, around: &Around<'_>) -> Result<Done, Refusal> {
    if around.is_kept_back {
        return Ok(Done::read(json!({
            "open": null,
            "note": format!("The person is in Personal now. {KEPT_BACK}"),
        })));
    }
    let Some(open) = around.open else {
        return Ok(Done::read(json!({
            "open": null,
            "note": "Nothing is open yet. list_projects has all there is.",
        })));
    };
    let workspaces = records.list_workspaces().await?;
    let workspace = (workspaces.iter().find(|one| one.id == open.workspace_id))
        .ok_or_else(|| Refusal::new("The workspace that was open is gone."))?;
    let mut says = json!({ "workspace": describe_workspace(workspace) });
    if let Some(id) = open.project_id {
        let projects = records.list_projects(open.workspace_id).await?;
        if let Some(project) = projects.iter().find(|project| project.id == id) {
            says["project"] = json!({
                "id": id,
                "name": project.details.name,
                "description": project.details.description,
            });
            says["codebase"] = open_code(records, open, id).await?;
        }
    } else {
        says["note"] = "The person is on the home page of the workspace, in no project.".into();
    }
    if let Some(pull) = &open.pull_request {
        says["pull_request"] = json!({
            "number": pull.number,
            "note": "The person has it on screen. read_pull_request reads it.",
        });
    }
    if let Some(id) = open.record_id {
        // What was just deleted is not open any more.
        says["on_screen"] = on_screen(records, id).await.unwrap_or(Value::Null);
    }
    Ok(Done::read(says))
}

async fn open_code(records: &Records, open: &OpenNow, project: Id) -> Result<Value, Refusal> {
    let codebases = records.list_codebases(open.workspace_id, project).await?;
    let is_open = |id| open.codebase_id == Some(id);
    let Some(codebase) = (codebases.iter().find(|one| is_open(one.id))).or(codebases.first())
    else {
        return Ok(Value::Null);
    };
    let mut says = code::describe(codebase).await;
    if let Some(file) = open.file.as_ref().filter(|_| is_open(codebase.id)) {
        says["open_file"] = code::describe_file(codebase, file);
    }
    let others = codebases.iter().filter(|other| other.id != codebase.id);
    says["other_codebases"] = others.map(|other| json!(other.folder.as_path())).collect();
    Ok(says)
}

async fn on_screen(records: &Records, id: Id) -> Result<Value, Refusal> {
    Ok(match records.whereabouts(id).await? {
        Some(Whereabouts::Item {
            workspace,
            project,
            id,
        }) => {
            let item = records.read_item(workspace, project, id).await?;
            json!({ "id": id, "kind": item.details.content.kind(), "title": item.details.title,
                "revision": item.revision })
        }
        Some(Whereabouts::Tracker(at)) => {
            let board = records.read_board(at).await?;
            json!({ "id": id, "kind": "tracker", "title": board.tracker.details.name, "key": board.tracker.key })
        }
        Some(Whereabouts::Ticket { at, id }) => {
            let ticket = records.read_ticket(at, id).await?.summary;
            let key = records.read_board(at).await?.tracker.key;
            json!({ "ticket": format!("{}-{}", key.as_str(), ticket.ticket_number), "kind": ticket.kind,
                "title": ticket.title, "revision": ticket.revision })
        }
        Some(Whereabouts::Project { .. }) | None => Value::Null,
    })
}

/// A workspace by its name. Personal is said to be it, because another one can have the same name.
fn describe_workspace(workspace: &Workspace) -> Value {
    let mut says = json!({ "id": workspace.id, "name": workspace.name });
    if workspace.is_personal {
        says["is_personal"] = true.into();
    }
    says
}

pub(super) async fn projects(records: &Records, uses_personal: bool) -> Result<Done, Refusal> {
    let mut all = Vec::new();
    for workspace in records.list_workspaces().await? {
        let projects = records.list_projects(workspace.id).await?;
        let mut described = Vec::new();
        for project in &projects {
            // By its folder an agent knows which project it works for, whatever is on screen.
            let codebases = records.list_codebases(workspace.id, project.id).await?;
            let folders = codebases.iter().map(|one| json!(one.folder.as_path()));
            let mut says = organizing::describe_project(project);
            says["codebases"] = folders.collect();
            described.push(says);
        }
        let mut says = describe_workspace(&workspace);
        says["projects"] = described.into();
        all.push(says);
    }
    let mut says = json!({ "workspaces": all });
    if !uses_personal {
        says["note"] = KEPT_BACK.into();
    }
    Ok(Done::read(says))
}

pub(super) async fn contents(records: &Records, takes: ListContents) -> Result<Done, Refusal> {
    let Place { workspace, project } = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let mut folders = records.list_folders(workspace, project).await?;
    let mut items = records.list_items(workspace, project).await?;
    // The order of the person, in each folder.
    folders.sort_by_key(|folder| folder.place);
    items.sort_by_key(|item| item.place);
    let skip = takes.skip.unwrap_or(0);
    let shown = items.iter().skip(skip).take(MOST_ITEMS).map(|item| {
        json!({ "id": item.id, "kind": item.kind, "title": item.title, "folder": item.folder_id, "place": item.place,
            "changed": moment(item.updated_at) })
    });
    let mut says = json!({
        "folders": folders.iter()
            .map(organizing::describe_folder)
            .collect::<Vec<_>>(),
        "items": shown.collect::<Vec<_>>(),
    });
    let left = items.len().saturating_sub(skip + MOST_ITEMS);
    if left > 0 {
        says["more_items"] = left.into();
    }
    let announcements = records.list_announcements(workspace, project).await?;
    says["announcements"] = (announcements.iter())
        .map(organizing::describe_announcement)
        .collect();
    let pins = records.list_pins(workspace, project).await?;
    says["pinned"] = (pins.iter())
        .map(|pin| json!({ "id": pin.id, "kind": pin.kind, "title": pin.title, "project": pin.project_id }))
        .collect();
    match project {
        Some(project) => {
            let trackers = records.list_trackers(workspace, project).await?;
            says["trackers"] = trackers.iter().map(summary_of_tracker).collect();
            let mut codebases = Vec::new();
            for codebase in records.list_codebases(workspace, project).await? {
                codebases.push(json!(codebase.folder.as_path()));
            }
            says["codebases"] = codebases.into();
        }
        None => {
            // Only Personal has any.
            let reminders = records.list_reminders(workspace).await?;
            if !reminders.is_empty() {
                says["reminders"] = (reminders.iter())
                    .map(organizing::describe_reminder)
                    .collect();
            }
        }
    }
    Ok(Done::read(says))
}

fn summary_of_tracker(summary: &TrackerSummary) -> Value {
    let tracker = &summary.tracker;
    json!({ "id": tracker.id, "key": tracker.key, "name": tracker.details.name, "open_tickets": summary.open })
}

pub(super) async fn search(records: &Records, takes: Search) -> Result<Done, Refusal> {
    let words = Refusal::of("words", Line::parse(&takes.words))?;
    let found = records.search(words, MOST_FOUND).await?;
    let found: Vec<_> = found.iter().map(describe_found).collect();
    Ok(Done::read(json!({ "found": found })))
}

fn describe_found(found: &Found) -> Value {
    let (id, project) = match found.at {
        Whereabouts::Project { id, .. } => (id, None),
        Whereabouts::Item { id, project, .. } => (id, project),
        Whereabouts::Tracker(at) => (at.id, Some(at.project_id)),
        Whereabouts::Ticket { at, id } => (id, Some(at.project_id)),
    };
    let mut says = match &found.kind {
        FoundKind::Project => json!({ "kind": "project" }),
        FoundKind::Item(kind) => json!({ "kind": kind }),
        FoundKind::Tracker(key) => json!({ "kind": "tracker", "key": key }),
        FoundKind::Ticket(kind, name) => json!({ "kind": kind, "ticket": name }),
    };
    says["id"] = json!(id);
    says["title"] = found.title.as_str().into();
    if let Some(project) = project {
        says["project"] = json!(project);
    } else if let Whereabouts::Item { workspace, .. } = found.at {
        says["workspace"] = json!(workspace);
    }
    if let Some(excerpt) = &found.excerpt {
        says["excerpt"] = excerpt.as_str().into();
    }
    says
}

pub(super) async fn item(records: &Records, takes: ReadItem) -> Result<Done, Refusal> {
    whole(records, &takes.id).await.map(Done::read)
}

/// Reads as many of them as one answer has room for.
pub(super) async fn items(records: &Records, takes: ReadItems) -> Result<Done, Refusal> {
    let ids = takes.ids;
    if ids.is_empty() || ids.len() > MOST_READ {
        return Err(Refusal(format!("Give 1 to {MOST_READ} `ids`.")));
    }
    let mut read = Vec::new();
    let mut length = 0;
    for id in &ids {
        // One that somebody just deleted does not keep the others.
        let says = match whole(records, id).await {
            Ok(says) => says,
            Err(why) => json!({ "id": id, "not_there": why.0 }),
        };
        length += says.to_string().len();
        if !read.is_empty() && length > LONGEST_READ {
            break;
        }
        read.push(says);
    }
    let left = &ids[read.len()..];
    let mut says = json!({ "items": read });
    if !left.is_empty() {
        says["not_read"] = json!(left);
    }
    Ok(Done::read(says))
}

/// An item with what it is linked to.
async fn whole(records: &Records, id: &str) -> Result<Value, Refusal> {
    let at = place::item(records, id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    let mut says = describe(&item);
    says["workspace"] = json!(at.workspace);

    let items = records.list_items(at.workspace, at.project).await?;
    let linked = (items.iter())
        .filter(|other| other.linked.contains(&at.id))
        .map(|other| json!({ "id": other.id, "kind": other.kind, "title": other.title }));
    let mut linked: Vec<_> = linked.collect();
    if let Some(project) = at.project {
        let tickets = (records.list_linked_tickets(at.workspace, project, at.id)).await?;
        linked.extend(tickets.iter().map(|linked| {
            let name = format!(
                "{}-{}",
                linked.tracker_key.as_str(),
                linked.ticket.ticket_number
            );
            json!({ "ticket": name, "title": linked.ticket.title, "column": linked.column.name })
        }));
    }
    says["linked"] = linked.into();
    Ok(says)
}

/// All that is written in an item, and the revision to change it on.
pub(super) fn describe(item: &Item) -> Value {
    let content = &item.details.content;
    let mut says = json!({
        "id": item.id,
        "kind": content.kind(),
        "title": item.details.title,
        "revision": item.revision,
        "project": item.project_id,
        "changed": moment(item.updated_at),
    });
    match content {
        Content::Plan(plan) => {
            says["goal"] = json!(plan.goal);
            says["approach"] = json!(plan.approach);
            let decisions = plan.decisions.as_slice().iter().map(|decision| {
                json!({ "title": decision.title, "why": decision.why, "instead_of": decision.instead_of })
            });
            says["decisions"] = decisions.collect();
            says["steps"] = json!(plan.steps);
            says["open_questions"] = json!(plan.open_questions);
        }
        Content::Document(document) => {
            says["text"] = json!(document.text);
            says["screens"] = json!(match document.screens {
                Screens::Headings => "large_headings",
                Screens::AllHeadings => "all_headings",
                Screens::Breaks => "breaks_only",
            });
        }
        Content::Page(page) => says["html"] = json!(page.html),
        Content::Scratch(scratch) => says["text"] = json!(scratch.text),
        Content::Canvas(canvas) => canvas::describe(canvas, &mut says),
    }
    says
}

pub(super) fn moment(at: OffsetDateTime) -> String {
    at.format(&Rfc3339).unwrap_or_default()
}
