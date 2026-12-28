//! The items of a project or of a workspace, and the house format: what each kind of item is made of. An item holds what each section says,
//! never how it looks, so two of one kind look the same, whoever or whatever wrote them.

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use super::canvas::Canvas;
use crate::values::{Id, Line, List, Text};

/// An item as the page gets it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Item {
    #[ts(type = "string")]
    pub id: Id,
    /// The project it is in, or nothing for one of the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    /// The folder it is in, or nothing at the top level.
    #[ts(type = "string | null")]
    pub folder_id: Option<Id>,
    /// Where it stands among what is beside it, folders and items alike: the lowest comes first. It counts nothing.
    pub place: u32,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub details: ItemDetails,
    /// Each section of the format of its kind, in order, and whether it is there.
    pub format: Vec<Part>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// What a list of items says of one.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ItemSummary {
    #[ts(type = "string")]
    pub id: Id,
    /// The folder it is in, or nothing at the top level.
    #[ts(type = "string | null")]
    pub folder_id: Option<Id>,
    /// Where it stands among what is beside it, folders and items alike: the lowest comes first. It counts nothing.
    pub place: u32,
    pub kind: ItemKind,
    #[ts(type = "string")]
    pub title: Line<120>,
    pub revision: u32,
    /// The items it is linked to, each of which names it too.
    #[ts(type = "Array<string>")]
    pub linked: Vec<Id>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// An item in a list of those of a whole workspace, which says where each is.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RecentItem {
    /// The project it is in, or nothing for one of the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    pub item: ItemSummary,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ItemKind {
    Plan,
    Document,
    Canvas,
    Page,
    Scratch,
}

/// What is written in an item. Its texts are Markdown, but for a page, which is HTML.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ItemDetails {
    #[ts(type = "string")]
    pub title: Line<120>,
    pub content: Content,
}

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

/// A plan. Each section can be empty, so that what is written so far is always kept.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Plan {
    #[ts(type = "string")]
    pub goal: Text<10_000>,
    #[ts(type = "string")]
    pub approach: Text<10_000>,
    #[ts(as = "Vec<Decision>")]
    pub decisions: List<Decision, 50>,
    /// In the order they are taken.
    #[ts(type = "Array<string>")]
    pub steps: List<Line<300>, 100>,
    #[ts(type = "string")]
    pub open_questions: Text<10_000>,
    #[serde(default, skip_serializing_if = "Look::is_default")]
    #[ts(optional, as = "Option<Look>")]
    pub look: Look,
}

/// Something that was decided in a plan.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Decision {
    /// Nothing until the person has written it.
    #[ts(type = "string | null")]
    pub title: Option<Line<200>>,
    #[ts(type = "string")]
    pub why: Text<2000>,
    /// What was not chosen. It can be empty.
    #[ts(type = "string")]
    pub instead_of: Text<2000>,
}

/// A document.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Document {
    #[ts(type = "string")]
    pub text: Text<50_000>,
    /// A document that was written before it could be presented says nothing of it.
    #[serde(default)]
    pub screens: Screens,
    #[serde(default, skip_serializing_if = "Look::is_default")]
    #[ts(optional, as = "Option<Look>")]
    pub look: Look,
}

/// How a plan, a document or a scratch looks, for as much of it as the person chose for this one. What is not there is as
/// they have it on their Mac for all of them.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Look {
    /// Whether it has the grain of smooth paper.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub texture: Option<bool>,
    /// Whether it has a cable at its side, with a strand to each thing that it shows.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub cable: Option<bool>,
    /// How wide it is.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub width: Option<Width>,
}

/// How wide a plan, a document or a scratch is, where its place has the room.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum Width {
    /// As wide as lines are read well.
    Normal,
    /// With more room for tables and for what it shows.
    Wide,
    /// All of its place.
    Full,
}

impl Look {
    fn is_default(&self) -> bool {
        *self == Self::default()
    }
}

/// Where a new screen starts when a document is presented. One also starts at each `<!-- pagebreak -->` in the text.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum Screens {
    /// At the large headings: those of the first and the second level.
    #[default]
    Headings,
    /// At every heading.
    AllHeadings,
    /// At no heading.
    Breaks,
}

/// A page of HTML, for what Markdown cannot say, which an AI app made or the person brought in. It is one file with its styles, and what runs in it is
/// nothing: see [`crate::pages`].
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Page {
    #[ts(type = "string")]
    pub html: Text<{ Page::MOST }>,
}

impl Page {
    /// The most that one can have, in UTF-16 code units.
    pub const MOST: usize = 300_000;
}

/// A text that is written down in a hurry, and thrown away as easily.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Scratch {
    #[ts(type = "string")]
    pub text: Text<50_000>,
    #[serde(default, skip_serializing_if = "Look::is_default")]
    #[ts(optional, as = "Option<Look>")]
    pub look: Look,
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

impl ItemKind {
    /// Whether a project has items of this kind, or else a workspace itself, which is Personal or another one.
    pub(super) fn is_in(self, project: Option<Id>, is_personal: bool) -> bool {
        match self {
            Self::Plan | Self::Document | Self::Canvas | Self::Page => true,
            Self::Scratch => is_personal && project.is_none(),
        }
    }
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

impl Decision {
    fn is_finished(&self) -> bool {
        self.title.is_some() && !self.why.as_str().is_empty()
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, from_value, json};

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
