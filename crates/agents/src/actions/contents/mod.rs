//! What is in a project, or in a workspace itself.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::records::{PinnedNote, Records, TrackerSummary};

use super::done::{Done, moment};
use super::places::Place;
use super::refusal::Refusal;
use super::{folders, places, reminders};

/// The most items of an answer. An app cuts one that is too long, wherever that is.
const MOST_ITEMS: usize = 200;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ListContents {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// How many items to pass over, when an answer before said that there are more.
    #[serde(default)]
    pub(super) skip: Option<usize>,
}

pub(super) async fn list(records: &Records, takes: ListContents) -> Result<Done, Refusal> {
    let Place { workspace, project } = places::place(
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
            .map(folders::describe)
            .collect::<Vec<_>>(),
        "items": shown.collect::<Vec<_>>(),
    });
    let left = items.len().saturating_sub(skip).saturating_sub(MOST_ITEMS);
    if left > 0 {
        says["more_items"] = left.into();
    }
    let notes = records.list_pinned_notes(workspace, project).await?;
    says["notes"] = (notes.iter()).map(note).collect();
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
                says["reminders"] = (reminders.iter()).map(reminders::describe).collect();
            }
        }
    }
    Ok(Done::read(says))
}

fn note(note: &PinnedNote) -> Value {
    let by = (note.author_app.as_ref()).map_or("a person", |app| app.as_str());
    json!({
        "id": note.id,
        "title": note.details.title,
        "text": note.details.text,
        "by": by,
        "posted": moment(note.created_at),
    })
}

fn summary_of_tracker(summary: &TrackerSummary) -> Value {
    let tracker = &summary.tracker;
    json!({ "id": tracker.id, "key": tracker.key, "name": tracker.details.name, "open_tickets": summary.open })
}
