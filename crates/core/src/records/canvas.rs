//! What is on a canvas: cards, groups around them, and lines between them. Its shape is that of JSON Canvas 1.0
//! (jsoncanvas.org), so that one can be read from such a file and written to one. It differs in three ways: a card shows an
//! item by its id where a file has a path, a colour has a name where a file has a number, and nothing is left out.

use std::collections::HashSet;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::values::{Id, List, Text, Whole};

/// The most that the texts of a canvas hold together, in UTF-16 code units. It is saved whole at each change.
const MOST_TEXT: usize = 200_000;

/// Where a node is, in pixels at a zoom of 100%. It grows to the right and down, and can be below zero.
type Place = Whole<-1_000_000, 1_000_000>;
/// The width or the height of a node, in the same pixels.
type Size = Whole<20, 20_000>;

/// A canvas. The first node is drawn below all others and the last one above them, but a group is below every card.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(try_from = "Unchecked")]
#[ts(export)]
pub struct Canvas {
    #[ts(as = "Vec<CanvasNode>")]
    pub nodes: List<CanvasNode, 500>,
    #[ts(as = "Vec<CanvasEdge>")]
    pub edges: List<CanvasEdge, 1000>,
}

/// What a canvas is read from, before what its parts say of each other is checked.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Unchecked {
    nodes: List<CanvasNode, 500>,
    edges: List<CanvasEdge, 1000>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "type", rename_all = "lowercase")]
#[ts(export)]
pub enum CanvasNode {
    Text(TextNode),
    Item(ItemNode),
    Group(GroupNode),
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

/// A line between two nodes.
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

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum LineEnd {
    None,
    Arrow,
}

impl CanvasNode {
    pub fn id(&self) -> Id {
        match self {
            Self::Text(node) => node.id,
            Self::Item(node) => node.id,
            Self::Group(node) => node.id,
        }
    }

    fn text(&self) -> &str {
        match self {
            Self::Text(node) => node.text.as_str(),
            Self::Item(_) => "",
            Self::Group(node) => node.label.as_str(),
        }
    }
}

impl TryFrom<Unchecked> for Canvas {
    type Error = &'static str;

    fn try_from(Unchecked { nodes, edges }: Unchecked) -> Result<Self, Self::Error> {
        let all: HashSet<Id> = nodes.as_slice().iter().map(CanvasNode::id).collect();
        let mut ids = all.clone();
        ids.extend(edges.as_slice().iter().map(|edge| edge.id));
        if ids.len() < nodes.as_slice().len() + edges.as_slice().len() {
            return Err("two parts of a canvas have the same id");
        }
        for edge in edges.as_slice() {
            if edge.from_node == edge.to_node {
                return Err("a line of a canvas leads back to its own node");
            }
            if !all.contains(&edge.from_node) || !all.contains(&edge.to_node) {
                return Err("a line of a canvas leads to a node that is not there");
            }
        }
        let texts = (nodes.as_slice().iter().map(CanvasNode::text))
            .chain(edges.as_slice().iter().map(|edge| edge.label.as_str()));
        if texts.map(|text| text.encode_utf16().count()).sum::<usize>() > MOST_TEXT {
            return Err("the texts of a canvas are too long together");
        }
        Ok(Self { nodes, edges })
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
            "toEnd": "arrow", "colour": "cyan", "label": "elects"})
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
        let whole = json!({"nodes": [group, card(ONE), item], "edges": [line(ONE, OTHER)]});

        let canvas: Canvas = from_value(whole.clone()).expect("it is a canvas");

        assert_eq!(to_value(canvas).unwrap(), whole);
    }

    #[test]
    fn should_refuse_parts_that_do_not_fit_each_other() {
        assert!(read(&[card(ONE), card(OTHER)], &[line(ONE, OTHER)]).is_ok());
        assert!(read(&[card(ONE), card(ONE)], &[]).is_err());
        assert!(read(&[card(ONE), card(OTHER), card(LINE)], &[line(ONE, OTHER)]).is_err());
        assert!(read(&[card(ONE)], &[line(ONE, OTHER)]).is_err());
        assert!(read(&[card(ONE)], &[line(ONE, ONE)]).is_err());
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
