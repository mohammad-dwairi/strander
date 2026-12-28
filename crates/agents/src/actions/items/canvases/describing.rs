use serde_json::{Map, Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{
    Canvas, CanvasColour, CanvasEdge, CanvasNode, LineEnd, LineStyle, Shape,
};

/// A canvas in the words in which an app changes it.
pub(in crate::actions::items) fn describe(canvas: &Canvas, says: &mut Value) {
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

pub(super) fn part(node: &CanvasNode) -> Map<String, Value> {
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
