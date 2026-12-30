//! Changes a canvas for somebody who does not see it, such as an AI app: it says what is on it and what belongs together, also as a
//! text in Mermaid, and gets a canvas in which everything has its size and its place.
//!
//! The code that knows how a diagram is read and laid out is the page's own, `src/records/canvas/`, so a diagram is the same
//! whoever drew it. `pnpm board` writes what is needed of it into `engine/board.js`, which is built in here. It runs in an engine that has
//! the language and nothing else: no file, no network, no other program. What it is given are values and never code, it gets
//! so much memory and time, and what it gives back is read as strictly as what the page sends.

mod changes;
mod engine;

use serde::Deserialize;
use strander_core::records::Canvas;

pub use changes::{
    BoardBackground, CanvasChanges, EndSign, LineChange, NewLine, NewPart, PagePaper, PartChange,
    PartColor, PartKind,
};

/// Why a canvas was not changed.
#[derive(Debug, thiserror::Error)]
pub enum BoardError {
    /// What was asked for cannot be, in words for whoever asked.
    #[error("{0}")]
    Refused(String),
    /// It took too long or too much, or the code is wrong.
    #[error("The canvas could not be changed: {0}")]
    Failed(String),
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum Answer {
    Canvas(Canvas),
    Refused(String),
}

/// Makes all of the changes, or none. It takes a while for a large canvas, so it is not for a thread that others wait for.
///
/// # Errors
///
/// Fails when the changes do not fit the canvas, when the diagram cannot be read, and when it takes too long.
pub fn change(canvas: &Canvas, changes: &CanvasChanges) -> Result<Canvas, BoardError> {
    let failed = |error: &dyn std::fmt::Display| BoardError::Failed(error.to_string());
    let given = [
        serde_json::to_string(canvas).map_err(|error| failed(&error))?,
        serde_json::to_string(changes).map_err(|error| failed(&error))?,
    ];
    let context = engine::engine(engine::MOST_TIME).map_err(|error| failed(&error))?;
    let answer = context.with(|engine| engine::run(&engine, given).map_err(BoardError::Failed))?;
    match serde_json::from_str(&answer) {
        Ok(Answer::Canvas(canvas)) => Ok(canvas),
        Ok(Answer::Refused(why)) => Err(BoardError::Refused(why)),
        // Whatever the code does not check itself, such as a name that is too long, the type of a canvas does.
        Err(error) => Err(BoardError::Refused(format!(
            "A canvas cannot hold this: {error}."
        ))),
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn nothing() -> Canvas {
        serde_json::from_value(json!({ "nodes": [], "edges": [], "background": "dots" })).unwrap()
    }

    fn drawn(canvas: &Canvas, text: &str) -> Result<Canvas, BoardError> {
        let diagram = Some(text.to_owned());
        let changes = CanvasChanges {
            diagram,
            ..CanvasChanges::default()
        };
        change(canvas, &changes)
    }

    #[test]
    fn should_draw_every_kind_of_diagram_without_a_window() {
        for (text, nodes, edges) in [
            (
                "flowchart TD\n  A[Basket] --> B{Paid?}\n  B -->|No| A",
                2,
                2,
            ),
            ("classDiagram\n  Animal <|-- Duck", 2, 1),
            ("erDiagram\n  ORDER ||--o{ LINE : has", 2, 1),
            ("stateDiagram-v2\n  [*] --> Open", 2, 1),
            ("stateDiagram-v2\n  state a <<fork>>\n  Open --> a", 2, 1),
            ("sequenceDiagram\n  Page->>Core: read", 1, 0),
        ] {
            let canvas = drawn(&nothing(), text).unwrap();

            assert_eq!(canvas.nodes.as_slice().len(), nodes, "{text}");
            assert_eq!(canvas.edges.as_slice().len(), edges, "{text}");
        }
    }

    #[test]
    fn should_say_what_is_wrong_and_where() {
        let error = drawn(&nothing(), "flowchart TD\n  a[Open").unwrap_err();

        assert!(matches!(error, BoardError::Refused(why) if why.starts_with("Line 2: ")));
    }

    #[test]
    fn should_refuse_what_a_canvas_cannot_hold() {
        let long = "x".repeat(201);
        let group = json!({ "key": "a", "kind": "group", "text": long });
        let changes = CanvasChanges {
            add_parts: vec![serde_json::from_value(group).unwrap()],
            ..CanvasChanges::default()
        };

        let error = change(&nothing(), &changes).unwrap_err();
        assert!(matches!(error, BoardError::Refused(why) if !why.contains(&long)));
    }

    #[test]
    fn should_take_what_is_given_as_a_text_and_never_as_code() {
        for text in [
            "`${newId()}`",
            "\"); globalThis.newId = 1; (\"",
            "one\u{2028}two </script>",
        ] {
            let card = json!({ "key": "a", "kind": "card", "text": text });
            let changes = CanvasChanges {
                add_parts: vec![serde_json::from_value(card).unwrap()],
                ..CanvasChanges::default()
            };
            let canvas = serde_json::to_value(change(&nothing(), &changes).unwrap()).unwrap();

            assert_eq!(canvas["nodes"][0]["text"], text);
        }
    }

    #[test]
    fn should_lay_out_the_largest_diagram() {
        let lines = (1..500).map(|to| format!("n{} --> n{to}\nn{} --> n{to}", to / 3, to / 7));
        let text = format!("flowchart TD\n{}", lines.collect::<Vec<_>>().join("\n"));

        let canvas = drawn(&nothing(), &text).unwrap();
        assert_eq!(canvas.nodes.as_slice().len(), 500);
    }
}
