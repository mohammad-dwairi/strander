//! What was done, by whom, and an app taking back what it did.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::json;
use strander_core::foundation::values::Id;
use strander_core::records::{Activity, AppName, Did, Records};

use super::done::{Done, moment};
use super::places::{self, WorkPlace};
use super::refusal::Refusal;
use crate::access::is_of;

/// The most changes of an answer, and how many of the last ones an app can take back.
const MOST_CHANGES: usize = 100;

const MOST_LOOKED_AT: usize = 1000;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ListChanges {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for all that is in it, the projects too.
    #[serde(default)]
    pub(super) workspace: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct OneChange {
    /// The number of the change, which list_changes gives.
    pub(super) change: u32,
}

pub(super) async fn list(records: &Records, takes: ListChanges) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let all = records
        .list_activity(at.workspace, at.project, MOST_CHANGES)
        .await?;
    let all = all.iter().map(|one| {
        json!({
            "change": one.id,
            "by": one.app.as_ref().map_or("the person", |app| app.as_str()),
            "at": moment(one.at),
            "to": one.place,
            "did": one.did,
            "is_undone": one.undone_by.is_some(),
        })
    });
    Ok(Done::read(json!({ "changes": all.collect::<Vec<_>>() })))
}

/// A change that is listed, with its workspace.
async fn listed(records: &Records, id: u32) -> Result<(Id, Activity), Refusal> {
    for workspace in records.list_workspaces().await? {
        let all = records
            .list_activity(workspace.id, None, MOST_LOOKED_AT)
            .await?;
        if let Some(one) = all.into_iter().find(|one| one.id == id) {
            return Ok((workspace.id, one));
        }
    }
    Err(Refusal::new(
        "There is no such change any more. list_changes has the last ones.",
    ))
}

pub(super) async fn read(records: &Records, takes: OneChange) -> Result<Done, Refusal> {
    let (workspace, change) = listed(records, takes.change).await?;
    let text = records.read_change(workspace, change.id).await?;
    let text = text.ok_or_else(|| Refusal::new("This change changed no text."))?;
    Ok(Done::read(
        json!({ "to": change.place, "states": text.states }),
    ))
}

/// Takes back a change of the app itself, by the rules of the core: never over what somebody did since.
pub(super) async fn undo(
    records: &Records,
    app: &AppName,
    takes: OneChange,
) -> Result<Done, Refusal> {
    let (workspace, change) = listed(records, takes.change).await?;
    if (change.app.as_ref()).is_none_or(|by| !is_of(by, app)) {
        return Err(Refusal::new(
            "This change is not yours. You can take back your own, and the person every one, in Activity.",
        ));
    }
    records.undo_change(workspace, change.id).await?;
    let done = json!({ "undone": true });
    // What was created is gone now, so there is nothing to lead to.
    if change.did == Did::Create {
        return Ok(Done::gone(done));
    }
    let about = WorkPlace {
        workspace_id: workspace,
        project_id: change.project_id,
        place: change.place,
    };
    Ok(Done::at(done, about))
}
