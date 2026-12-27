//! What an app does on a canvas. It says what is there and what belongs together, and `strander_board` gives that its place.

use serde_json::{Map, Value, json};
use strander_board::{BoardError, CanvasChanges};
use strander_core::records::{
    Canvas, CanvasColour, CanvasEdge, CanvasNode, Content, Item, LineEnd, LineStyle, Records, Shape,
};
use strander_core::values::Id;
use tokio::task;

use super::arguments::{ChangeCanvas, CreateCanvas, DrawDiagram};
use super::place;
use super::writing::{self, line};
use super::{Done, Refusal};

pub(super) async fn create(records: &Records, takes: CreateCanvas) -> Result<Done, Refusal> {
    let changes = CanvasChanges {
        diagram: takes.diagram,
        ..CanvasChanges::default()
    };
    let canvas = changed(Canvas::default(), changes).await?;
    let place = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    writing::create(
        records,
        place,
        takes.folder.as_deref(),
        &takes.title,
        Content::Canvas(canvas),
    )
    .await
}

pub(super) async fn draw(records: &Records, takes: DrawDiagram) -> Result<Done, Refusal> {
    let changes = CanvasChanges {
        diagram: Some(takes.diagram),
        ..CanvasChanges::default()
    };
    change_on(records, &takes.id, takes.revision, None, changes).await
}

pub(super) async fn change(records: &Records, takes: ChangeCanvas) -> Result<Done, Refusal> {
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
    let at = place::item(records, id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    // The ids that are named are those of the revision that was read, so say that first.
    if item.revision != revision {
        return Err(strander_core::records::RecordError::ItemChanged.into());
    }
    let Item { mut details, .. } = item;
    let Content::Canvas(canvas) = details.content else {
        return Err(Refusal::new(
            "This is no canvas. change_plan changes a plan and change_document a document.",
        ));
    };
    let shown = (changes.add_parts.iter()).filter_map(|part| part.item.as_deref());
    let shown: Vec<_> = shown.collect();
    if !shown.is_empty() {
        let items = records.list_items(at.workspace, at.project).await?;
        for shown in shown {
            let id = place::id("item", shown)?;
            if id == at.id || !items.iter().any(|item| item.id == id) {
                return Err(Refusal(format!(
                    "A canvas shows the plans, documents and other canvases of its own project, and {id} is none of them."
                )));
            }
        }
    }
    if let Some(title) = title {
        details.title = line("title", title)?;
    }
    let before = canvas.clone();
    let canvas = changed(canvas, changes).await?;
    let new = new_parts(&before, &canvas);
    details.content = Content::Canvas(canvas);
    let mut done = writing::save(records, at, revision, details).await?;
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

fn new_parts(before: &Canvas, after: &Canvas) -> Value {
    let is_new = |node: &&CanvasNode| {
        let nodes = before.nodes.as_slice();
        !nodes.iter().any(|old| old.id() == node.id())
    };
    let new = (after.nodes.as_slice().iter()).filter(is_new).map(|node| {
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

/// A canvas in the words in which an app changes it.
pub(super) fn describe(canvas: &Canvas, says: &mut Value) {
    let nodes = canvas.nodes.as_slice();
    let parts = nodes.iter().map(|node| {
        let mut says = part(node);
        if let Some(group) = group_of(node, nodes) {
            says.insert("group".to_owned(), json!(group));
        }
        Value::Object(says)
    });
    says["background"] = json!(canvas.background);
    says["parts"] = parts.collect();
    says["lines"] = canvas.edges.as_slice().iter().map(described_line).collect();
}

fn part(node: &CanvasNode) -> Map<String, Value> {
    let (kind, colour, more) = match node {
        CanvasNode::Text(card) => ("card", card.colour, json!({ "text": card.text })),
        CanvasNode::Page(page) => (
            "page",
            page.colour,
            json!({ "text": page.text, "paper": page.paper }),
        ),
        CanvasNode::Item(item) => ("item", item.colour, json!({ "item": item.item_id })),
        CanvasNode::Group(group) => ("group", group.colour, json!({ "text": group.label })),
        CanvasNode::Shape(shape) => (
            kind_of(shape.shape),
            shape.colour,
            json!({
                "text": shape.name,
                "stereotype": shape.stereotype,
                "fields": shape.fields,
                "methods": shape.methods,
            }),
        ),
    };
    let [x, y, width, height] = node.bounds();
    let mut says = Map::from_iter([
        ("id".to_owned(), json!(node.id())),
        ("kind".to_owned(), json!(kind)),
    ]);
    if let Value::Object(more) = more {
        let is_said = |value: &Value| *value != json!("") && *value != json!([]);
        says.extend(more.into_iter().filter(|(_, value)| is_said(value)));
    }
    says.extend(color(colour));
    says.insert(
        "box".to_owned(),
        json!({ "x": x, "y": y, "width": width, "height": height }),
    );
    says
}

fn described_line(edge: &CanvasEdge) -> Value {
    let mut says = Map::from_iter([
        ("id".to_owned(), json!(edge.id)),
        ("from".to_owned(), json!(edge.from_node)),
        ("to".to_owned(), json!(edge.to_node)),
        ("from_end".to_owned(), json!(sign_of(edge.from_end))),
        ("to_end".to_owned(), json!(sign_of(edge.to_end))),
    ]);
    for (name, words) in [
        ("label", edge.label.as_str()),
        ("from_label", edge.from_label.as_str()),
        ("to_label", edge.to_label.as_str()),
    ] {
        if !words.is_empty() {
            says.insert(name.to_owned(), json!(words));
        }
    }
    if edge.style == LineStyle::Dashed {
        says.insert("dashed".to_owned(), json!(true));
    }
    says.extend(color(edge.colour));
    Value::Object(says)
}

fn color(colour: Option<CanvasColour>) -> Option<(String, Value)> {
    colour.map(|colour| ("color".to_owned(), json!(colour)))
}

/// The innermost group that a node lies in.
fn group_of(node: &CanvasNode, nodes: &[CanvasNode]) -> Option<Id> {
    let [x, y, width, height] = node.bounds();
    let area = |node: &CanvasNode| {
        let [_, _, width, height] = node.bounds();
        width * height
    };
    let groups = nodes.iter().filter(|group| {
        let [left, top, wide, high] = group.bounds();
        matches!(group, CanvasNode::Group(_))
            && group.id() != node.id()
            && left <= x
            && top <= y
            && x + width <= left + wide
            && y + height <= top + high
            // Two groups of the same box are not in each other.
            && (!matches!(node, CanvasNode::Group(_)) || area(node) < area(group))
    });
    groups.min_by_key(|group| area(group)).map(CanvasNode::id)
}

fn kind_of(shape: Shape) -> &'static str {
    match shape {
        Shape::Process => "process",
        Shape::Terminal => "terminal",
        Shape::Decision => "decision",
        Shape::Data => "data",
        Shape::Database => "database",
        Shape::Circle => "circle",
        Shape::State => "state",
        Shape::Start => "start",
        Shape::End => "end",
        Shape::Fork => "fork",
        Shape::Component => "component",
        Shape::Actor => "actor",
        Shape::UseCase => "use_case",
        Shape::Note => "note",
        Shape::Class => "class",
        Shape::Entity => "table",
    }
}

fn sign_of(end: LineEnd) -> &'static str {
    match end {
        LineEnd::None => "none",
        LineEnd::Arrow => "arrow",
        LineEnd::Open => "open",
        LineEnd::Triangle => "triangle",
        LineEnd::Diamond => "diamond",
        LineEnd::HollowDiamond => "hollow_diamond",
        LineEnd::One => "one",
        LineEnd::ZeroOrOne => "zero_or_one",
        LineEnd::OneOrMore => "one_or_more",
        LineEnd::ZeroOrMore => "zero_or_more",
    }
}
