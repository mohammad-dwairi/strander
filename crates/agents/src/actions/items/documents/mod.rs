//! Documents, and the scratches of the person, which are one text too.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::json;
use strander_core::records::{Content, Document, Look, Records, Scratch, Screens};

use super::answering::Answer;
use super::replacing::{Replacement, rewrite};
use super::{answering, saving, versions};
use crate::actions::done::Done;
use crate::actions::given::{line, text};
use crate::actions::places;
use crate::actions::refusal::Refusal;

/// Where a new screen starts when a document is presented. One also starts at each line `<!-- pagebreak -->` in its text.
#[derive(Debug, Clone, Copy, Deserialize, JsonSchema)]
#[serde(rename_all = "snake_case")]
pub(crate) enum GivenScreens {
    LargeHeadings,
    AllHeadings,
    BreaksOnly,
}

impl From<GivenScreens> for Screens {
    fn from(screens: GivenScreens) -> Self {
        match screens {
            GivenScreens::LargeHeadings => Self::Headings,
            GivenScreens::AllHeadings => Self::AllHeadings,
            GivenScreens::BreaksOnly => Self::Breaks,
        }
    }
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateDocument {
    /// The id of the project it goes into.
    #[serde(default)]
    pub(in crate::actions) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(in crate::actions) workspace: Option<String>,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(in crate::actions) folder: Option<String>,
    /// Its name, in one line of at most 120 characters. Do not repeat it at the top of the text.
    pub(in crate::actions) title: String,
    /// The text, as Markdown.
    pub(in crate::actions) text: String,
    /// Where a new screen starts when it is presented. Without it, that is at the large headings.
    #[serde(default)]
    pub(in crate::actions) screens: Option<GivenScreens>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateScratch {
    /// The text, as Markdown.
    pub(in crate::actions) text: String,
    /// Its name, in one line of at most 120 characters. Without it, Strander gives it the next free one, such as scratch3.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
}

/// A part of the text to replace.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct DocumentReplacement {
    /// The words as they are written now. They have to be there exactly once.
    find: String,
    /// What stands there instead.
    with: String,
    /// The id of the comment that asked for it, if one did. The person sees apart what none asked for.
    #[serde(default)]
    comment: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeDocument {
    /// The id of the document or the scratch.
    pub(in crate::actions) id: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// Parts to replace, one after another.
    #[serde(default)]
    pub(in crate::actions) replace: Option<Vec<DocumentReplacement>>,
    /// Of a document alone: where a new screen starts when it is presented.
    #[serde(default)]
    pub(in crate::actions) screens: Option<GivenScreens>,
    /// The whole new text, as Markdown, instead of `replace`.
    #[serde(default)]
    pub(in crate::actions) text: Option<String>,
    /// Of a document alone: what you changed and why, in one line of at most 120 characters. The person reads it beside the version
    /// that your changes make. Changes within ten minutes are one version, so say it of all of them with the last one.
    #[serde(default)]
    pub(in crate::actions) note: Option<String>,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreateDocument,
) -> Result<Done, Refusal> {
    let content = Content::Document(Document {
        text: text("text", &takes.text)?,
        screens: takes.screens.map_or_else(Screens::default, Screens::from),
        look: Look::default(),
    });
    let place = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    saving::create(
        records,
        place,
        takes.folder.as_deref(),
        &takes.title,
        content,
    )
    .await
}

pub(in crate::actions) async fn create_scratch(
    records: &Records,
    takes: CreateScratch,
) -> Result<Done, Refusal> {
    let place = places::personal(records).await?;
    let text = text("text", &takes.text)?;
    let title = match takes.title {
        Some(title) => title,
        None => {
            let items = records.list_items(place.workspace, None).await?;
            let is_free = |name: &String| items.iter().all(|item| item.title.as_str() != name);
            (1..)
                .map(|number| format!("scratch{number}"))
                .find(is_free)
                .unwrap_or_default()
        }
    };
    saving::create(
        records,
        place,
        None,
        &title,
        Content::Scratch(Scratch {
            text,
            look: Look::default(),
        }),
    )
    .await
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangeDocument,
) -> Result<Done, Refusal> {
    let at = places::item(records, &takes.id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    let mut details = item.details;
    let note = (takes.note.as_deref())
        .map(|note| line("note", note))
        .transpose()?;
    let is_document = matches!(details.content, Content::Document(_));
    let mut answers = Vec::new();
    let mut parts = Vec::new();
    for DocumentReplacement {
        find,
        with,
        comment,
    } in takes.replace.iter().flatten()
    {
        if let Some(comment) = comment {
            answers.push(Answer {
                comment: answering::open(records, at, comment).await?,
                was: find.clone(),
                is: with.clone(),
            });
        }
        parts.push(Replacement {
            find: find.clone(),
            with: with.clone(),
        });
    }
    let written = match &mut details.content {
        Content::Document(document) => {
            if let Some(screens) = takes.screens {
                document.screens = screens.into();
            }
            &mut document.text
        }
        Content::Scratch(_) if takes.screens.is_some() => {
            return Err(Refusal::new("Only a document has `screens`."));
        }
        Content::Scratch(_) if note.is_some() => {
            return Err(Refusal::new(
                "Only a document has versions, so leave `note` out.",
            ));
        }
        Content::Scratch(scratch) => &mut scratch.text,
        _ => {
            return Err(Refusal::new(
                "This is no document and no scratch. change_page changes a page, change_canvas a canvas and change_tour a tour.",
            ));
        }
    };
    rewrite(
        written,
        ("text", takes.text.as_deref()),
        takes.replace.is_some().then_some(parts.as_slice()),
        item.revision == takes.revision,
    )?;
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    let mut done = saving::save(records, at, takes.revision, details).await?;
    if is_document {
        if let Some(note) = note {
            versions::note(records, at, takes.revision + 1, note).await;
        }
        answering::note(records, at, answers).await;
        done.value["version"] = json!(versions::last(records, at).await?);
    }
    Ok(done)
}
