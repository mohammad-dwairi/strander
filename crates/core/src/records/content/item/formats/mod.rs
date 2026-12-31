//! What is written in each kind of item. It is never how that looks, but for the few choices of [`Look`], so two of one kind
//! look the same, whoever or whatever wrote them.

mod canvas;
mod document;
mod html_page;
mod look;
mod scratch;
mod tour;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::ItemKind;
pub use canvas::{
    Background, Bend, Canvas, CanvasColour, CanvasEdge, CanvasNode, GroupNode, ItemNode, LineEnd,
    LineStyle, PageNode, Paper, Shape, ShapeNode, Side, TextNode,
};
pub use document::{Document, Screens};
pub use html_page::Page;
pub use look::{Look, Width};
pub use scratch::Scratch;
pub use tour::{Tour, TourCode, TourLines, TourPull, TourStep};

/// What is written in an item, by its kind.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "lowercase")]
#[ts(export)]
pub enum Content {
    Document(Document),
    Canvas(Canvas),
    Page(Page),
    Tour(Tour),
    Scratch(Scratch),
}

impl Content {
    pub fn kind(&self) -> ItemKind {
        match self {
            Self::Document(_) => ItemKind::Document,
            Self::Canvas(_) => ItemKind::Canvas,
            Self::Page(_) => ItemKind::Page,
            Self::Tour(_) => ItemKind::Tour,
            Self::Scratch(_) => ItemKind::Scratch,
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, from_value, json};

    use super::document::Screens;
    use super::*;

    #[test]
    fn should_keep_where_the_screens_of_a_document_start() {
        let read = |content| match from_value(content).unwrap() {
            Content::Document(document) => document.screens,
            other => panic!("{other:?} is no document"),
        };

        for screens in [Screens::Headings, Screens::AllHeadings, Screens::Breaks] {
            let content = json!({"kind": "document", "text": "", "screens": screens});
            assert_eq!(read(content), screens);
        }
    }

    #[test]
    fn should_keep_how_it_looks_only_where_the_person_chose_it() {
        for mut content in [
            json!({"kind": "document", "text": "", "screens": "headings"}),
            json!({"kind": "scratch", "text": ""}),
        ] {
            let same = |content: &Value| {
                let read: Content = from_value(content.clone()).unwrap();
                serde_json::to_value(read).unwrap()
            };
            assert_eq!(same(&content), content);
            for look in [
                json!({"texture": true}),
                json!({"texture": false, "cable": true}),
                json!({"width": "normal"}),
                json!({"cable": true, "width": "wide"}),
                json!({"width": "full"}),
            ] {
                content["look"] = look;
                assert_eq!(same(&content), content);
            }
            content["look"] = json!({});
            assert!(same(&content).get("look").is_none());
            for look in [json!({"font": "Inter"}), json!({"width": "900px"})] {
                content["look"] = look;
                assert!(from_value::<Content>(content.clone()).is_err());
            }
        }
    }

    #[test]
    fn should_refuse_what_the_format_of_the_kind_does_not_have() {
        let read = |content| from_value::<Content>(content);
        assert!(read(json!({"kind": "document", "text": "", "screens": "headings"})).is_ok());
        assert!(read(json!({"kind": "document", "text": ""})).is_err());
        assert!(read(json!({"kind": "scratch", "text": ""})).is_ok());
        assert!(
            read(json!({"kind": "canvas", "nodes": [], "edges": [], "background": "dots"})).is_ok()
        );
        assert!(read(json!({"kind": "canvas", "nodes": [], "edges": [], "background": "dots", "text": ""})).is_err());
        assert!(read(json!({"kind": "canvas", "nodes": [], "background": "dots"})).is_err());
        assert!(read(json!({"kind": "scratch", "text": "", "colour": "red"})).is_err());
        assert!(
            read(json!({"kind": "document", "text": "", "screens": "headings", "colour": "red"}))
                .is_err()
        );
        assert!(read(json!({"kind": "document", "text": "", "screens": "slides"})).is_err());
        assert!(read(json!({"kind": "document"})).is_err());
        assert!(read(json!({"text": ""})).is_err());
        assert!(read(json!({"kind": "story", "text": ""})).is_err());
    }
}
