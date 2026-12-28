//! The items of a project or of a workspace, and the house format: what each kind of item is made of. An item holds what each section says,
//! never how it looks, so two of one kind look the same, whoever or whatever wrote them.

mod canvas;
mod document;
mod html_page;
mod look;
mod plan;
mod scratch;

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
pub use plan::{Decision, Plan};
pub use scratch::Scratch;

/// The sections of an item, by its kind.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(tag = "kind", rename_all = "lowercase")]
#[ts(export)]
pub enum Content {
    Plan(Plan),
    Document(Document),
    Canvas(Canvas),
    Page(Page),
    Scratch(Scratch),
}

/// A section of an item's format.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Part {
    pub section: Section,
    pub state: PartState,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub enum Section {
    Goal,
    Approach,
    Decisions,
    Steps,
    OpenQuestions,
    Text,
    Cards,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum PartState {
    Empty,
    /// A decision in it has no title or no reason.
    Unfinished,
    Written,
}

impl Content {
    pub fn kind(&self) -> ItemKind {
        match self {
            Self::Plan(_) => ItemKind::Plan,
            Self::Document(_) => ItemKind::Document,
            Self::Canvas(_) => ItemKind::Canvas,
            Self::Page(_) => ItemKind::Page,
            Self::Scratch(_) => ItemKind::Scratch,
        }
    }

    /// Checks each section against the format of the kind.
    pub fn format(&self) -> Vec<Part> {
        let written = |is_written| match is_written {
            true => PartState::Written,
            false => PartState::Empty,
        };
        let part = |section, state| Part { section, state };
        match self {
            Self::Plan(plan) => vec![
                part(Section::Goal, written(!plan.goal.as_str().is_empty())),
                part(
                    Section::Approach,
                    written(!plan.approach.as_str().is_empty()),
                ),
                part(
                    Section::Decisions,
                    match plan.decisions.as_slice() {
                        [] => PartState::Empty,
                        all if all.iter().all(Decision::is_finished) => PartState::Written,
                        _ => PartState::Unfinished,
                    },
                ),
                part(Section::Steps, written(!plan.steps.as_slice().is_empty())),
                part(
                    Section::OpenQuestions,
                    written(!plan.open_questions.as_str().is_empty()),
                ),
            ],
            Self::Document(Document { text, .. }) | Self::Scratch(Scratch { text, .. }) => {
                vec![part(Section::Text, written(!text.as_str().is_empty()))]
            }
            Self::Page(Page { html }) => {
                vec![part(Section::Text, written(!html.as_str().is_empty()))]
            }
            Self::Canvas(canvas) => {
                vec![part(
                    Section::Cards,
                    written(!canvas.nodes.as_slice().is_empty()),
                )]
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, from_value, json};

    use super::document::Screens;
    use super::*;

    fn plan(decisions: Value) -> Value {
        json!({"kind": "plan", "goal": "Under 400 ms", "approach": "", "decisions": decisions,
            "steps": ["Keep the connection warm"], "openQuestions": ""})
    }

    #[test]
    fn should_say_which_sections_of_a_plan_are_there() {
        let states = |decisions| {
            let content: Content = from_value(plan(decisions)).unwrap();
            let parts = content.format().into_iter();
            parts.map(|part| part.state).collect::<Vec<_>>()
        };
        let whole = json!({"title": "Send receipts later", "why": "Nobody waits", "insteadOf": ""});
        let no_reason = json!({"title": "Send receipts later", "why": " ", "insteadOf": ""});
        let no_title = json!({"title": null, "why": "Nobody waits", "insteadOf": ""});
        use PartState::{Empty, Unfinished, Written};

        assert_eq!(
            states(json!([])),
            [Written, Empty, Empty, Written, Empty],
            "a section without words is empty"
        );
        assert_eq!(states(json!([whole]))[2], Written);
        assert_eq!(states(json!([whole, no_reason]))[2], Unfinished);
        assert_eq!(states(json!([no_title]))[2], Unfinished);
    }

    #[test]
    fn should_keep_where_the_screens_of_a_document_start() {
        let read = |content| match from_value(content).unwrap() {
            Content::Document(document) => document.screens,
            other => panic!("{other:?} is no document"),
        };

        assert_eq!(
            read(json!({"kind": "document", "text": ""})),
            Screens::Headings,
            "one that was saved before"
        );
        for screens in [Screens::Headings, Screens::AllHeadings, Screens::Breaks] {
            let content = json!({"kind": "document", "text": "", "screens": screens});
            assert_eq!(read(content), screens);
        }
    }

    #[test]
    fn should_keep_how_it_looks_only_where_the_person_chose_it() {
        for mut content in [
            plan(json!([])),
            json!({"kind": "document", "text": "", "screens": "headings"}),
            json!({"kind": "scratch", "text": ""}),
        ] {
            let same = |content: &Value| {
                let read: Content = from_value(content.clone()).unwrap();
                serde_json::to_value(read).unwrap()
            };
            assert_eq!(same(&content), content, "one that was saved before");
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
        let mut more = plan(json!([]));
        more["risks"] = json!("None");

        assert!(read(json!({"kind": "document", "text": ""})).is_ok());
        assert!(read(json!({"kind": "scratch", "text": ""})).is_ok());
        assert!(read(json!({"kind": "canvas", "nodes": [], "edges": []})).is_ok());
        assert!(read(json!({"kind": "canvas", "nodes": [], "edges": [], "text": ""})).is_err());
        assert!(read(json!({"kind": "canvas", "nodes": []})).is_err());
        assert!(read(json!({"kind": "scratch", "text": "", "goal": "None"})).is_err());
        assert!(read(json!({"kind": "document", "text": "", "goal": "None"})).is_err());
        assert!(read(json!({"kind": "document", "text": "", "screens": "slides"})).is_err());
        assert!(read(json!({"kind": "document"})).is_err());
        // What a document was called once, which only the files of an older Strander say.
        assert!(read(json!({"kind": "note", "text": ""})).is_err());
        assert!(read(json!({"kind": "story", "text": ""})).is_err());
        assert!(read(json!({"text": ""})).is_err());
        assert!(read(more).is_err());
        assert!(read(plan(json!([{"title": "No reason given"}]))).is_err());
    }
}
