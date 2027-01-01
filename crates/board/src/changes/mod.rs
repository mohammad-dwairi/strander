//! What can be asked of a canvas. An AI fills these in, so the words on them are for it. They say what something is and what it
//! belongs to, and leave to the page's code where it goes and how large it gets.

use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// All that is changed on a canvas at once, or none of it.
#[derive(Debug, Default, Clone, Serialize, TS)]
#[ts(export)]
pub struct CanvasChanges {
    /// The ids of parts and lines that go.
    pub remove: Vec<String>,
    pub change_parts: Vec<PartChange>,
    pub change_lines: Vec<LineChange>,
    pub add_parts: Vec<NewPart>,
    pub add_lines: Vec<NewLine>,
    /// A diagram in Mermaid, which is put beside what is there.
    pub diagram: Option<String>,
    /// Whether everything gets a new place at the end.
    pub tidy: bool,
    pub background: Option<BoardBackground>,
}

/// What is behind everything on a canvas.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, JsonSchema, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum BoardBackground {
    Dots,
    Plain,
}

/// The paper of a page.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, JsonSchema, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PagePaper {
    Light,
    Dark,
}

/// Something new on a canvas.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewPart {
    /// A name of your own for it, such as "api", by which the lines and groups of this call name it.
    pub key: String,
    pub kind: PartKind,
    /// What is written on it: Markdown on a card or a page, and the name of a shape or a group.
    #[serde(default)]
    pub text: Option<String>,
    /// Of an item alone: the id of the document, canvas or page that it shows.
    #[serde(default)]
    pub item: Option<String>,
    /// Of a class alone: what kind of class it is, such as "interface".
    #[serde(default)]
    pub stereotype: Option<String>,
    /// The attributes of a class or the columns of a table, one in each.
    #[serde(default)]
    pub fields: Option<Vec<String>>,
    /// The operations of a class, one in each.
    #[serde(default)]
    pub methods: Option<Vec<String>>,
    #[serde(default)]
    pub color: Option<PartColor>,
    /// Of a page alone: whether it is on light or on dark paper.
    #[serde(default)]
    pub paper: Option<PagePaper>,
    /// The key or the id of the group that it goes into.
    #[serde(default)]
    pub group: Option<String>,
    /// Of a group alone: the ids of parts on the canvas that it is drawn around.
    #[serde(default)]
    pub around: Option<Vec<String>>,
}

/// A new line between two parts.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewLine {
    /// The key or the id of the part it starts at.
    pub from: String,
    /// The key or the id of the part it leads to.
    pub to: String,
    #[serde(default)]
    pub label: Option<String>,
    /// What stands at its start, such as "1".
    #[serde(default)]
    pub from_label: Option<String>,
    /// What stands at its end, such as "0..*".
    #[serde(default)]
    pub to_label: Option<String>,
    /// The sign at its start. Without it, that is what is usual between two such parts.
    #[serde(default)]
    pub from_end: Option<EndSign>,
    /// The sign at its end, one of the same.
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub to_end: Option<EndSign>,
    #[serde(default)]
    pub dashed: Option<bool>,
    /// As in `add_parts`.
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub color: Option<PartColor>,
}

/// A part that is there and says something else from now on. Only what is given changes.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PartChange {
    /// The id of the part.
    pub id: String,
    /// Another shape, as in `add_parts`. Only a shape can become another one.
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub kind: Option<PartKind>,
    /// All that is written on it: Markdown on a card or a page, and the name of a shape or a group.
    #[serde(default)]
    pub text: Option<String>,
    #[serde(default)]
    pub stereotype: Option<String>,
    /// All attributes of a class or columns of a table, also the ones that stay.
    #[serde(default)]
    pub fields: Option<Vec<String>>,
    /// All operations of a class, also the ones that stay.
    #[serde(default)]
    pub methods: Option<Vec<String>>,
    /// As in `add_parts`.
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub color: Option<PartColor>,
    #[serde(default)]
    pub paper: Option<PagePaper>,
    /// Where its left side goes, in the numbers that `box` of read_items has. What is in a group goes with it.
    #[serde(default)]
    pub x: Option<i32>,
    /// Where its top goes.
    #[serde(default)]
    pub y: Option<i32>,
    #[serde(default)]
    pub width: Option<i32>,
    #[serde(default)]
    pub height: Option<i32>,
    /// Whether it is drawn above everything else from now on.
    #[serde(default)]
    pub to_front: Option<bool>,
}

/// A line that is there and says something else from now on. Only what is given changes.
#[derive(Debug, Clone, Deserialize, Serialize, JsonSchema, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct LineChange {
    /// The id of the line.
    pub id: String,
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub from_label: Option<String>,
    #[serde(default)]
    pub to_label: Option<String>,
    /// As in `add_lines`.
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub from_end: Option<EndSign>,
    /// As in `add_lines`.
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub to_end: Option<EndSign>,
    #[serde(default)]
    pub dashed: Option<bool>,
    /// As in `add_parts`.
    #[serde(default)]
    #[schemars(with = "Option<String>")]
    pub color: Option<PartColor>,
}

/// What a part is. A card has a short text, a page, which is a sheet of paper, a long one, an item shows a document, a canvas or a page as it is now, and a
/// group is a frame around others. All else are the shapes of a diagram.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, JsonSchema, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PartKind {
    Card,
    Page,
    Item,
    Group,
    Process,
    Terminal,
    Decision,
    Data,
    Database,
    Circle,
    Note,
    Class,
    Table,
    Component,
    Actor,
    UseCase,
    State,
    Start,
    End,
    Fork,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, JsonSchema, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum PartColor {
    None,
    Red,
    Orange,
    Yellow,
    Green,
    Cyan,
    Purple,
}

/// The sign at an end of a line. In UML `triangle` is what is inherited, `diamond` the whole that owns its parts,
/// `hollow_diamond` the one that shares them, and `open` a dependency. The last four are how many rows of a table.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, JsonSchema, TS)]
#[serde(rename_all = "snake_case")]
#[ts(export)]
pub enum EndSign {
    None,
    Arrow,
    Open,
    Triangle,
    Diamond,
    HollowDiamond,
    One,
    ZeroOrOne,
    OneOrMore,
    ZeroOrMore,
}
