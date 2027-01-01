//! What the person has on screen.

mod code;
mod elsewhere;

use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{Records, Whereabouts};

use super::around::Around;
use super::done::Done;
use super::places::{KEPT_BACK, name_of};
use super::projects::describe_workspace;
use super::refusal::Refusal;
use crate::open::OpenNow;

/// An app that asks for something else is not to turn to what happens to be on screen.
const CAN_BE_UNRELATED: &str = "This is what the person looks at, and it can be unrelated to what they ask you. Go by it only when \
their words point at something without naming it. When they could mean something else too, ask before you change anything.";

pub(super) async fn context(records: &Records, around: &Around<'_>) -> Result<Done, Refusal> {
    if around.is_kept_back {
        return Ok(Done::read(json!({
            "open": null,
            "note": format!("The person is in something now that is closed to AI. {KEPT_BACK}"),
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
    let mut says = json!({ "workspace": describe_workspace(workspace), "note": CAN_BE_UNRELATED });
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
        says["note"] = format!(
            "The person is on the home page of the workspace, in no project. {CAN_BE_UNRELATED}"
        )
        .into();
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
    if !around.elsewhere.is_empty() {
        says["other_windows"] = elsewhere::describe(records, &workspaces, around.elsewhere).await?;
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
            let tracker = records.read_board(at).await?.tracker;
            json!({ "ticket": name_of(&tracker, &ticket), "kind": ticket.kind,
                "title": ticket.title, "revision": ticket.revision })
        }
        Some(Whereabouts::Project { .. }) | None => Value::Null,
    })
}
