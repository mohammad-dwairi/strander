//! What an app does on a canvas. It says what is there and what belongs together, and `strander_board` gives that its place.

mod describing;

use std::collections::HashSet;

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::Value;
use strander_board::{
    BoardBackground, BoardError, CanvasChanges, LineChange, NewLine, NewPart, PartChange,
};
use strander_core::foundation::values::Id;
use strander_core::records::{Canvas, CanvasNode, Content, Item, RecordError, Records};
use tokio::task;

use super::saving;
use crate::actions::done::Done;
use crate::actions::given::line;
use crate::actions::places;
use crate::actions::refusal::Refusal;
pub(super) use describing::describe;
use describing::part;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateCanvas {
    /// The id of the project it goes into.
    #[serde(default)]
    pub(in crate::actions) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(in crate::actions) workspace: Option<String>,
    /// The id of a folder there to put it in.
    #[serde(default)]
    pub(in crate::actions) folder: Option<String>,
    /// Its name, in one line of at most 120 characters.
    pub(in crate::actions) title: String,
    /// A diagram in Mermaid that it begins with.
    #[serde(default)]
    pub(in crate::actions) diagram: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct DrawDiagram {
    /// The id of the canvas.
    pub(in crate::actions) id: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// The diagram in Mermaid.
    pub(in crate::actions) diagram: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeCanvas {
    /// The id of the canvas.
    pub(in crate::actions) id: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(in crate::actions) title: Option<String>,
    /// New cards, pages, items, groups and shapes.
    #[serde(default)]
    pub(in crate::actions) add_parts: Option<Vec<NewPart>>,
    /// New lines, between new parts and parts that are there.
    #[serde(default)]
    pub(in crate::actions) add_lines: Option<Vec<NewLine>>,
    /// Parts that say something else from now on.
    #[serde(default)]
    pub(in crate::actions) change_parts: Option<Vec<PartChange>>,
    /// Lines that say something else from now on.
    #[serde(default)]
    pub(in crate::actions) change_lines: Option<Vec<LineChange>>,
    /// The ids of parts and lines to take away. A line goes with its part, and what is in a group stays.
    #[serde(default)]
    pub(in crate::actions) take_away: Option<Vec<String>>,
    /// Whether to give everything on the canvas a new place at the end. It moves what the person put somewhere, so only say so
    /// for a canvas that you made, or when they ask for it.
    #[serde(default)]
    pub(in crate::actions) tidy: Option<bool>,
    /// Whether the board has dots behind everything, or nothing.
    #[serde(default)]
    pub(in crate::actions) background: Option<BoardBackground>,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreateCanvas,
) -> Result<Done, Refusal> {
    let changes = CanvasChanges {
        diagram: takes.diagram,
        ..CanvasChanges::default()
    };
    let canvas = changed(Canvas::default(), changes).await?;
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
        Content::Canvas(canvas),
    )
    .await
}

pub(in crate::actions) async fn draw(
    records: &Records,
    takes: DrawDiagram,
) -> Result<Done, Refusal> {
    let changes = CanvasChanges {
        diagram: Some(takes.diagram),
        ..CanvasChanges::default()
    };
    change_on(records, &takes.id, takes.revision, None, changes).await
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangeCanvas,
) -> Result<Done, Refusal> {
    let changes = CanvasChanges {
        remove: takes.take_away.unwrap_or_default(),
        change_parts: takes.change_parts.unwrap_or_default(),
        change_lines: takes.change_lines.unwrap_or_default(),
        add_parts: takes.add_parts.unwrap_or_default(),
        add_lines: takes.add_lines.unwrap_or_default(),
        diagram: None,
        tidy: takes.tidy.unwrap_or_default(),
        background: takes.background,
    };
    let title = takes.title.as_deref();
    change_on(records, &takes.id, takes.revision, title, changes).await
}

async fn change_on(
    records: &Records,
    id: &str,
    revision: u32,
    title: Option<&str>,
    changes: CanvasChanges,
) -> Result<Done, Refusal> {
    let at = places::item(records, id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    // The ids that are named are those of the revision that was read, so say that first.
    if item.revision != revision {
        return Err(RecordError::ItemChanged.into());
    }
    let Item { mut details, .. } = item;
    let Content::Canvas(canvas) = details.content else {
        return Err(Refusal::new(
            "This is no canvas. change_document changes a document and change_page a page.",
        ));
    };
    let shown = (changes.add_parts.iter()).filter_map(|part| part.item.as_deref());
    let shown: Vec<_> = shown.collect();
    if !shown.is_empty() {
        let items = records.list_items(at.workspace, at.project).await?;
        for shown in shown {
            let id = places::id("item", shown)?;
            if id == at.id || !items.iter().any(|item| item.id == id) {
                return Err(Refusal(format!(
                    "A canvas shows the documents, pages and other canvases of its own project, and {id} is none of them."
                )));
            }
        }
    }
    if let Some(title) = title {
        details.title = line("title", title)?;
    }
    let known = canvas.nodes.as_slice().iter().map(CanvasNode::id).collect();
    let canvas = changed(canvas, changes).await?;
    let new = new_parts(&known, &canvas);
    details.content = Content::Canvas(canvas);
    let mut done = saving::save(records, at, revision, details).await?;
    // With their ids, an app can go on without reading all of it again.
    done.value["new_parts"] = new;
    Ok(done)
}

async fn changed(canvas: Canvas, changes: CanvasChanges) -> Result<Canvas, Refusal> {
    let work = task::spawn_blocking(move || strander_board::change(&canvas, &changes));
    match work.await {
        Ok(Ok(canvas)) => Ok(canvas),
        Ok(Err(BoardError::Refused(why))) => Err(Refusal(format!("Nothing was changed. {why}"))),
        Ok(Err(BoardError::Failed(why))) => {
            log::error!("A canvas could not be changed for an app: {why}");
            Err(Refusal::new(
                "Nothing was changed. Strander could not lay this out: try it in smaller parts.",
            ))
        }
        Err(_) => Err(Refusal::new("Nothing was changed. Strander is closing.")),
    }
}

fn new_parts(known: &HashSet<Id>, canvas: &Canvas) -> Value {
    let nodes = canvas.nodes.as_slice().iter();
    let new = nodes.filter(|node| !known.contains(&node.id()));
    let new = new.map(|node| {
        let mut says = part(node);
        // What it says is known to whoever wrote it, and these are enough to tell one from another.
        says.retain(|field, _| ["id", "kind", "text"].contains(&field.as_str()));
        if let Some(Value::String(text)) = says.get_mut("text") {
            *text = text.chars().take(80).collect();
        }
        Value::Object(says)
    });
    new.collect()
}
