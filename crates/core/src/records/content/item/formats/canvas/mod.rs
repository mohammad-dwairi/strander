//! What is on a canvas: cards, groups around them, and lines between them. Its shape is that of JSON Canvas 1.0
//! (jsoncanvas.org), so that one can be read from such a file and written to one. It differs in three ways: a card shows an
//! item by its id where a file has a path, a colour has a name where a file has a number, and nothing is left out. Beyond it
//! are pages of paper, the look of the board, the shapes of a diagram, and the ends, the dashes and the numbers of its lines. A shape says what it is and never
//! how it looks, so that a person, a tool and an AI session draw the same diagram.

use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::foundation::values::{Id, List, Text, Whole};

/// The most that the texts of a canvas hold together, in UTF-16 code units. It is saved whole at each change.
const MOST_TEXT: usize = 200_000;

/// Where a node is, in pixels at a zoom of 100%. It grows to the right and down, and can be below zero.
type Place = Whole<-1_000_000, 1_000_000>;

/// The width or the height of a node, in the same pixels.
type Size = Whole<20, 20_000>;

/// A canvas. The first node is drawn below all others and the last one above them, but a group is below every card.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize, TS)]
#[serde(try_from = "Unchecked")]
#[ts(export)]
pub struct Canvas {
    #[ts(as = "Vec<CanvasNode>")]
    pub nodes: List<CanvasNode, 500>,
    #[ts(as = "Vec<CanvasEdge>")]
    pub edges: List<CanvasEdge, 1000>,
    pub background: Background,
}

/// What is behind everything on a canvas. Cards fall onto the same places with both.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum Background {
    #[default]
    Dots,
    Plain,
}

/// What a canvas is read from, before what its parts say of each other is checked.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Unchecked {
    nodes: List<CanvasNode, 500>,
    edges: List<CanvasEdge, 1000>,
    /// The first canvases do not say it.
    #[serde(default)]
    background: Background,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "type", rename_all = "lowercase")]
#[ts(export)]
pub enum CanvasNode {
    Text(TextNode),
    Page(PageNode),
    Item(ItemNode),
    Group(GroupNode),
    Shape(ShapeNode),
}

/// A card with a text of its own.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct TextNode {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "number")]
    pub x: Place,
    #[ts(type = "number")]
    pub y: Place,
    #[ts(type = "number")]
    pub width: Size,
    #[ts(type = "number")]
    pub height: Size,
    pub colour: Option<CanvasColour>,
    /// Markdown.
    #[ts(type = "string")]
    pub text: Text<10_000>,
}

/// A sheet of paper with a text that is as long as that of a document.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PageNode {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "number")]
    pub x: Place,
    #[ts(type = "number")]
    pub y: Place,
    #[ts(type = "number")]
    pub width: Size,
    #[ts(type = "number")]
    pub height: Size,
    pub colour: Option<CanvasColour>,
    pub paper: Paper,
    /// Markdown.
    #[ts(type = "string")]
    pub text: Text<50_000>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum Paper {
    Light,
    Dark,
}

/// A card that shows an item as it is now.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ItemNode {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "number")]
    pub x: Place,
    #[ts(type = "number")]
    pub y: Place,
    #[ts(type = "number")]
    pub width: Size,
    #[ts(type = "number")]
    pub height: Size,
    pub colour: Option<CanvasColour>,
    /// An item of the place that the canvas is in. It can be deleted by now.
    #[ts(type = "string")]
    pub item_id: Id,
}

/// A frame with a name. What lies wholly within it moves with it, and nothing else says what is in it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct GroupNode {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "number")]
    pub x: Place,
    #[ts(type = "number")]
    pub y: Place,
    #[ts(type = "number")]
    pub width: Size,
    #[ts(type = "number")]
    pub height: Size,
    pub colour: Option<CanvasColour>,
    /// It can be empty.
    #[ts(type = "string")]
    pub label: Text<200>,
}

/// A part of a diagram, such as a step, a class or a table.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct ShapeNode {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "number")]
    pub x: Place,
    #[ts(type = "number")]
    pub y: Place,
    #[ts(type = "number")]
    pub width: Size,
    #[ts(type = "number")]
    pub height: Size,
    pub colour: Option<CanvasColour>,
    pub shape: Shape,
    /// It can be empty.
    #[ts(type = "string")]
    pub name: Text<500>,
    /// What kind of class it is, such as `interface`, or empty. Other shapes have none.
    #[ts(type = "string")]
    pub stereotype: Text<80>,
    /// The attributes of a class or the columns of a table, one in each. Other shapes have none.
    #[ts(as = "Vec<String>")]
    pub fields: List<Text<200>, 50>,
    /// The operations of a class. Other shapes have none.
    #[ts(as = "Vec<String>")]
    pub methods: List<Text<200>, 50>,
}

/// What a part of a diagram is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Shape {
    /// A step that is taken.
    Process,
    /// Where a flow starts or ends.
    Terminal,
    Decision,
    /// What goes in or comes out.
    Data,
    Database,
    Circle,
    /// A state of a thing.
    State,
    /// The dot that a state diagram starts at, and the one it ends at.
    Start,
    End,
    /// A bar, where a flow parts into several at once or these meet again.
    Fork,
    Component,
    Actor,
    UseCase,
    Note,
    Class,
    /// A table of a database, or a thing with attributes.
    Entity,
}

/// A line between two nodes, or from one back to itself.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CanvasEdge {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub from_node: Id,
    pub from_side: Side,
    pub from_end: LineEnd,
    #[ts(type = "string")]
    pub to_node: Id,
    pub to_side: Side,
    pub to_end: LineEnd,
    pub colour: Option<CanvasColour>,
    /// It can be empty.
    #[ts(type = "string")]
    pub label: Text<200>,
    /// The first canvases have none of the fields below.
    #[serde(default)]
    pub style: LineStyle,
    /// What stands at its ends, such as how many of a class there can be. Each can be empty.
    #[serde(default = "nothing")]
    #[ts(type = "string")]
    pub from_label: Text<50>,
    #[serde(default = "nothing")]
    #[ts(type = "string")]
    pub to_label: Text<50>,
    /// Where it passes on its way, so that it keeps off the nodes between. It goes straight when there are none.
    #[serde(default = "no_bends")]
    #[ts(as = "Vec<Bend>")]
    pub bends: List<Bend, 20>,
}

/// A point that a line passes.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Bend {
    #[ts(type = "number")]
    pub x: Place,
    #[ts(type = "number")]
    pub y: Place,
}

fn nothing() -> Text<50> {
    Text::parse("").expect("no text breaks no rule")
}

fn no_bends() -> List<Bend, 20> {
    List::default()
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum LineStyle {
    #[default]
    Solid,
    Dashed,
}

/// The six colours of JSON Canvas, in the order of their numbers. What each looks like is the page's to say.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum CanvasColour {
    Red,
    Orange,
    Yellow,
    Green,
    Cyan,
    Purple,
}

/// The side of a node that a line meets, in its middle.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum Side {
    Top,
    Right,
    Bottom,
    Left,
}

/// What a line has at an end. In UML it says how two classes are related, and between two tables how many of one belong to
/// one of the other.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum LineEnd {
    None,
    Arrow,
    /// An arrow of two strokes: a dependency, or a way to go.
    Open,
    /// A hollow triangle: what is there is inherited, or implemented when the line is dashed.
    Triangle,
    /// A filled diamond: the whole that owns its parts.
    Diamond,
    /// A hollow one: the whole that shares them.
    HollowDiamond,
    One,
    ZeroOrOne,
    OneOrMore,
    ZeroOrMore,
}

impl CanvasNode {
    pub fn id(&self) -> Id {
        match self {
            Self::Text(node) => node.id,
            Self::Page(node) => node.id,
            Self::Item(node) => node.id,
            Self::Group(node) => node.id,
            Self::Shape(node) => node.id,
        }
    }

    /// Where it is and how large: its left, its top, its width and its height.
    pub fn bounds(&self) -> [i32; 4] {
        let (x, y, width, height) = match self {
            Self::Text(node) => (node.x, node.y, node.width, node.height),
            Self::Page(node) => (node.x, node.y, node.width, node.height),
            Self::Item(node) => (node.x, node.y, node.width, node.height),
            Self::Group(node) => (node.x, node.y, node.width, node.height),
            Self::Shape(node) => (node.x, node.y, node.width, node.height),
        };
        [x.get(), y.get(), width.get(), height.get()]
    }

    /// How long its texts are together, in UTF-16 code units.
    fn length(&self) -> usize {
        match self {
            Self::Text(node) => length(node.text.as_str()),
            Self::Page(node) => length(node.text.as_str()),
            Self::Item(_) => 0,
            Self::Group(node) => length(node.label.as_str()),
            Self::Shape(node) => {
                let rows = node.fields.as_slice().iter().chain(node.methods.as_slice());
                length(node.name.as_str())
                    + length(node.stereotype.as_str())
                    + rows.map(|row| length(row.as_str())).sum::<usize>()
            }
        }
    }
}

impl CanvasEdge {
    fn length(&self) -> usize {
        length(self.label.as_str())
            + length(self.from_label.as_str())
            + length(self.to_label.as_str())
    }
}

fn length(text: &str) -> usize {
    text.encode_utf16().count()
}

impl TryFrom<Unchecked> for Canvas {
    type Error = &'static str;

    fn try_from(canvas: Unchecked) -> Result<Self, Self::Error> {
        let Unchecked {
            nodes,
            edges,
            background,
        } = canvas;
        let all: HashSet<Id> = nodes.as_slice().iter().map(CanvasNode::id).collect();
        let mut ids = all.clone();
        ids.extend(edges.as_slice().iter().map(|edge| edge.id));
        if ids.len() < nodes.as_slice().len() + edges.as_slice().len() {
            return Err("two parts of a canvas have the same id");
        }
        for edge in edges.as_slice() {
            if !all.contains(&edge.from_node) || !all.contains(&edge.to_node) {
                return Err("a line of a canvas leads to a node that is not there");
            }
        }
        let length = (nodes.as_slice().iter().map(CanvasNode::length)).sum::<usize>()
            + (edges.as_slice().iter().map(CanvasEdge::length)).sum::<usize>();
        if length > MOST_TEXT {
            return Err("the texts of a canvas are too long together");
        }
        Ok(Self {
            nodes,
            edges,
            background,
        })
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, from_value, json, to_value};

    use super::*;

    const ONE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e01";

    const OTHER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e02";

    const LINE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e03";

    fn card(id: &str) -> Value {
        json!({"type": "text", "id": id, "x": -40, "y": 0, "width": 260, "height": 80, "colour": null, "text": "Raft"})
    }

    fn line(from: &str, to: &str) -> Value {
        json!({"id": LINE, "fromNode": from, "fromSide": "right", "fromEnd": "none", "toNode": to, "toSide": "left",
            "toEnd": "arrow", "colour": "cyan", "label": "elects", "style": "dashed", "fromLabel": "1",
            "toLabel": "0..*", "bends": [{"x": 300, "y": -20}]})
    }

    fn read(nodes: &[Value], edges: &[Value]) -> Result<Canvas, serde_json::Error> {
        from_value(json!({"nodes": nodes, "edges": edges}))
    }

    #[test]
    fn should_write_a_canvas_as_it_was_read() {
        let group = json!({"type": "group", "id": OTHER, "x": -60, "y": -20, "width": 300, "height": 120,
            "colour": "purple", "label": "Consensus"});
        let item = json!({"type": "item", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e04", "x": 0, "y": 0, "width": 400,
            "height": 400, "colour": null, "itemId": ONE});
        let class = json!({"type": "shape", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e05", "x": 0, "y": 0, "width": 220,
            "height": 140, "colour": null, "shape": "class", "name": "Payment", "stereotype": "interface",
            "fields": ["amount: Money"], "methods": ["charge()"]});
        let page = json!({"type": "page", "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e06", "x": 0, "y": 0, "width": 760,
            "height": 1080, "colour": null, "paper": "light", "text": "# Raft"});
        let whole = json!({"nodes": [group, card(ONE), item, class, page], "edges": [line(ONE, OTHER)],
            "background": "plain"});

        let canvas: Canvas = from_value(whole.clone()).expect("it is a canvas");

        assert_eq!(to_value(canvas).unwrap(), whole);
    }

    #[test]
    fn should_refuse_parts_that_do_not_fit_each_other() {
        assert!(read(&[card(ONE), card(OTHER)], &[line(ONE, OTHER)]).is_ok());
        assert!(read(&[card(ONE), card(ONE)], &[]).is_err());
        assert!(read(&[card(ONE), card(OTHER), card(LINE)], &[line(ONE, OTHER)]).is_err());
        assert!(read(&[card(ONE)], &[line(ONE, OTHER)]).is_err());
        assert!(read(&[card(ONE)], &[line(ONE, ONE)]).is_ok());
    }

    #[test]
    fn should_give_a_canvas_that_does_not_say_its_background_the_dots() {
        let canvas = read(&[card(ONE)], &[]).expect("it is a canvas");

        assert_eq!(canvas.background, Background::Dots);
    }

    #[test]
    fn should_let_a_page_be_as_long_as_a_document() {
        let page = |length: usize| {
            let mut page = card(ONE);
            page["type"] = json!("page");
            page["paper"] = json!("dark");
            page["text"] = json!("a".repeat(length));
            read(&[page], &[])
        };

        assert!(page(50_000).is_ok());
        assert!(page(50_001).is_err());
    }

    #[test]
    fn should_read_a_line_of_the_first_canvases() {
        let mut old = line(ONE, OTHER);
        for field in ["style", "fromLabel", "toLabel", "bends"] {
            old.as_object_mut().unwrap().remove(field);
        }

        let canvas = read(&[card(ONE), card(OTHER)], &[old]).expect("it is a canvas");

        let line = to_value(&canvas.edges.as_slice()[0]).unwrap();
        assert_eq!(line["style"], "solid");
        assert_eq!(line["bends"], json!([]));
        assert_eq!(
            (&line["fromLabel"], &line["toLabel"]),
            (&json!(""), &json!(""))
        );
        assert_eq!(line["label"], "elects");
    }

    #[test]
    fn should_refuse_a_card_that_breaks_a_rule() {
        for (field, value) in [
            ("x", json!(1_000_001)),
            ("y", json!(0.5)),
            ("width", json!(0)),
            ("colour", json!("#ff0000")),
            ("text", json!("a".repeat(10_001))),
            ("url", json!("https://web.invalid")),
        ] {
            let mut card = card(ONE);
            card[field] = value;
            assert!(read(&[card], &[]).is_err(), "{field}");
        }
    }

    #[test]
    fn should_refuse_more_text_than_a_save_should_carry() {
        let full = |many: usize| {
            let cards = (0..many).map(|number| {
                let mut card = card(&format!("0193b5e2-7c4a-7d3e-9f21-4a5b6c7d9{number:03}"));
                card["text"] = json!("a".repeat(10_000));
                card
            });
            read(&cards.collect::<Vec<_>>(), &[])
        };

        assert!(full(20).is_ok());
        assert!(full(21).is_err());
    }
}
