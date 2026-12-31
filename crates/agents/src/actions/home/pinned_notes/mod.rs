//! The pinned notes at the top of a home page.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{
    ActivityOfPlace, PinnedNote, PinnedNoteDetails, RecordError, Records,
};

use crate::actions::done::{Done, moment};
use crate::actions::given::{line, text};
use crate::actions::places::{self, Place, WorkPlace};
use crate::actions::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PinNote {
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
pub(crate) struct ChangePinnedNote {
    /// The id of the project whose home page it is on.
    #[serde(default)]
    pub(in crate::actions) project: Option<String>,
    /// The id of a workspace instead, for its Home.
    #[serde(default)]
    pub(in crate::actions) workspace: Option<String>,
    /// The id of the pinned note.
    pub(in crate::actions) note: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new title.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// Its new text.
    #[serde(default)]
    pub(in crate::actions) text: Option<String>,
}

pub(in crate::actions) async fn post(records: &Records, takes: PinNote) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let details = PinnedNoteDetails {
        title: line("title", &takes.title)?,
        text: text("text", &takes.text.unwrap_or_default())?,
    };
    let note = records
        .create_pinned_note(at.workspace, at.project, Id::new(), details)
        .await?;
    Ok(saved(at, &note))
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangePinnedNote,
) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = places::id("note", &takes.note)?;
    let notes = records.list_pinned_notes(at.workspace, at.project).await?;
    let mut details = (notes.into_iter())
        .find(|note| note.id == id)
        .ok_or(RecordError::PinnedNoteNotFound)?
        .details;
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    if let Some(given) = &takes.text {
        details.text = text("text", given)?;
    }
    let note = records
        .change_pinned_note(at.workspace, at.project, id, takes.revision, details)
        .await?;
    Ok(saved(at, &note))
}

fn saved(at: Place, note: &PinnedNote) -> Done {
    let place = ActivityOfPlace::PinnedNote {
        id: note.id,
        title: note.details.title.as_str().to_owned(),
    };
    Done::at(
        describe(note),
        WorkPlace {
            workspace_id: at.workspace,
            project_id: at.project,
            place,
        },
    )
}

pub(in crate::actions) fn describe(note: &PinnedNote) -> Value {
    let by = (note.author_app.as_ref()).map_or("a person", |app| app.as_str());
    json!({
        "id": note.id,
        "title": note.details.title,
        "text": note.details.text,
        "by": by,
        "posted": moment(note.created_at),
        "revision": note.revision,
    })
}
