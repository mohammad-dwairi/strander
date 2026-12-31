//! What is pinned to a home page.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::json;
use strander_core::records::{ActivityOfPlace, PinPage, Records, Whereabouts};

use crate::actions::done::Done;
use crate::actions::places::{self, WorkPlace};
use crate::actions::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PinRecord {
    /// The id of a document, a canvas, a page, a tour, a scratch or a tracker.
    pub(in crate::actions) id: String,
    /// `home` for Home, which shows what is pinned of the whole workspace, or `project` for the home page of its own project.
    pub(in crate::actions) page: GivenPage,
}

/// A home page that something is pinned to.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "lowercase")]
pub(crate) enum GivenPage {
    Home,
    Project,
}

impl From<GivenPage> for PinPage {
    fn from(page: GivenPage) -> Self {
        match page {
            GivenPage::Home => Self::Home,
            GivenPage::Project => Self::Project,
        }
    }
}

/// Puts an item or a tracker on a home page, or takes it from there.
pub(in crate::actions) async fn pin(
    records: &Records,
    takes: PinRecord,
    is_pinned: bool,
) -> Result<Done, Refusal> {
    let id = places::id("id", &takes.id)?;
    let about = if let Some(Whereabouts::Tracker(at)) = records.whereabouts(id).await? {
        let tracker = records.read_board(at).await?.tracker;
        WorkPlace {
            workspace_id: at.workspace_id,
            project_id: Some(at.project_id),
            place: ActivityOfPlace::Tracker {
                id,
                title: tracker.details.name.as_str().to_owned(),
            },
        }
    } else {
        let at = places::item(records, &takes.id).await?;
        let item = records.read_item(at.workspace, at.project, at.id).await?;
        places::of_item(at.workspace, &item)
    };
    let (workspace, project) = (about.workspace_id, about.project_id);
    (records
        .set_pin(workspace, project, id, takes.page.into(), is_pinned)
        .await)?;
    Ok(Done::at(json!({ "pinned": is_pinned }), about))
}
