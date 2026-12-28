//! The announcements at the top of a home page.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{
    ActivityOfPlace, Announcement, AnnouncementDetails, RecordError, Records,
};

use crate::actions::done::{Done, moment};
use crate::actions::given::{line, text};
use crate::actions::places::{self, Place, WorkPlace};
use crate::actions::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PostAnnouncement {
    /// The id of the project whose home page it is on.
    #[serde(default)]
    pub(in crate::actions) project: Option<String>,
    /// The id of a workspace instead, for its Home.
    #[serde(default)]
    pub(in crate::actions) workspace: Option<String>,
    /// What it is about, in one line of at most 120 characters.
    pub(in crate::actions) title: String,
    /// What else there is to know, as plain text of at most 1000 characters. One or two sentences are read best.
    #[serde(default)]
    pub(in crate::actions) text: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeAnnouncement {
    /// The id of the project whose home page it is on.
    #[serde(default)]
    pub(in crate::actions) project: Option<String>,
    /// The id of a workspace instead, for its Home.
    #[serde(default)]
    pub(in crate::actions) workspace: Option<String>,
    /// The id of the announcement.
    pub(in crate::actions) announcement: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new title.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// Its new text.
    #[serde(default)]
    pub(in crate::actions) text: Option<String>,
}

pub(in crate::actions) async fn post(
    records: &Records,
    takes: PostAnnouncement,
) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let details = AnnouncementDetails {
        title: line("title", &takes.title)?,
        text: text("text", takes.text.as_deref())?,
    };
    let announcement = records
        .create_announcement(at.workspace, at.project, Id::new(), details)
        .await?;
    Ok(saved(at, &announcement))
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangeAnnouncement,
) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = places::id("announcement", &takes.announcement)?;
    let announcements = records.list_announcements(at.workspace, at.project).await?;
    let mut details = (announcements.into_iter())
        .find(|announcement| announcement.id == id)
        .ok_or(RecordError::AnnouncementNotFound)?
        .details;
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    if let Some(given) = &takes.text {
        details.text = text("text", Some(given))?;
    }
    let announcement = records
        .change_announcement(at.workspace, at.project, id, takes.revision, details)
        .await?;
    Ok(saved(at, &announcement))
}

fn saved(at: Place, announcement: &Announcement) -> Done {
    let place = ActivityOfPlace::Announcement {
        id: announcement.id,
        title: announcement.details.title.as_str().to_owned(),
    };
    Done::at(
        describe(announcement),
        WorkPlace {
            workspace_id: at.workspace,
            project_id: at.project,
            place,
        },
    )
}

pub(in crate::actions) fn describe(announcement: &Announcement) -> Value {
    let by = (announcement.author_app.as_ref()).map_or("a person", |app| app.as_str());
    json!({
        "id": announcement.id,
        "title": announcement.details.title,
        "text": announcement.details.text,
        "by": by,
        "posted": moment(announcement.created_at),
        "revision": announcement.revision,
    })
}
