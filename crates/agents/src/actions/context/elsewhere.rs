//! What the windows show that the person did not use last: the names alone, for when they say "the other window".

use serde_json::{Value, json};
use strander_core::records::{Records, Workspace};

use super::on_screen;
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

/// The most windows that are named, those that were used last.
const MOST: usize = 10;

pub(super) async fn describe(
    records: &Records,
    workspaces: &[Workspace],
    windows: &[OpenNow],
) -> Result<Value, Refusal> {
    let mut all = Vec::new();
    for open in windows.iter().take(MOST) {
        let Some(workspace) = workspaces.iter().find(|one| one.id == open.workspace_id) else {
            continue;
        };
        let mut says = json!({ "workspace": workspace.name });
        if let Some(id) = open.project_id {
            let projects = records.list_projects(open.workspace_id).await?;
            let Some(project) = projects.iter().find(|project| project.id == id) else {
                continue;
            };
            says["project"] = json!({ "id": id, "name": project.details.name });
        }
        if let Some(id) = open.record_id {
            says["on_screen"] = on_screen(records, id).await.unwrap_or(Value::Null);
        }
        if let Some(file) = &open.file {
            says["open_file"] = json!(file.path.as_str());
        }
        if let Some(pull) = &open.pull_request {
            says["pull_request"] = json!({ "number": pull.number });
        }
        all.push(says);
    }
    Ok(all.into())
}
