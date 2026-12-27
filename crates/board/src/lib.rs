//! Changes a canvas for somebody who does not see it, such as an AI app: it says what is on it and what belongs together, also as a
//! text in Mermaid, and gets a canvas in which everything has its size and its place.
//!
//! The code that knows how a diagram is read and laid out is the page's own, `src/features/canvas/`, so a diagram is the same
//! whoever drew it. `pnpm board` writes what is needed of it into `board.js`, which is built in here. It runs in an engine that has
//! the language and nothing else: no file, no network, no other program. What it is given are values and never code, it gets
//! so much memory and time, and what it gives back is read as strictly as what the page sends.

mod changes;

use std::time::{Duration, Instant};

use rquickjs::{CatchResultExt, Context, Ctx, Function, Runtime};
use serde::Deserialize;
use strander_core::records::Canvas;
use strander_core::values::Id;

pub use changes::{
    BoardBackground, CanvasChanges, EndSign, LineChange, NewLine, NewPart, PagePaper, PartChange,
    PartColor, PartKind,
};

const CODE: &str = include_str!("board.js");
/// What the largest canvas needs is less than half of these.
const MOST_MEMORY: usize = 256 * 1024 * 1024;
const MOST_TIME: Duration = Duration::from_secs(20);
/// Less than what a thread has.
const MOST_STACK: usize = 1024 * 1024;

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
    let context = engine(MOST_TIME).map_err(|error| failed(&error))?;
    let answer = context.with(|engine| run(&engine, given).map_err(BoardError::Failed))?;
    match serde_json::from_str(&answer) {
        Ok(Answer::Canvas(canvas)) => Ok(canvas),
        Ok(Answer::Refused(why)) => Err(BoardError::Refused(why)),
        // Whatever the code does not check itself, such as a name that is too long, the type of a canvas does.
        Err(error) => Err(BoardError::Refused(format!(
            "A canvas cannot hold this: {error}."
        ))),
    }
}

/// The engine with its limits: it stops by itself after `time`.
fn engine(time: Duration) -> rquickjs::Result<Context> {
    let runtime = Runtime::new()?;
    runtime.set_memory_limit(MOST_MEMORY);
    runtime.set_max_stack_size(MOST_STACK);
    let end = Instant::now() + time;
    runtime.set_interrupt_handler(Some(Box::new(move || Instant::now() > end)));
    Context::full(&runtime)
}

fn run(engine: &Ctx<'_>, [canvas, changes]: [String; 2]) -> Result<String, String> {
    let run = || {
        let new_id = Function::new(engine.clone(), || Id::new().to_string())?;
        engine.globals().set("newId", new_id)?;
        engine.eval::<(), _>(CODE)?;
        let change: Function = engine.globals().get("changeCanvas")?;
        change.call((canvas, changes))
    };
    run()
        .catch(engine)
        // The place in the code, and never what somebody wrote.
        .map_err(|error| match error {
            rquickjs::CaughtError::Exception(exception) => exception
                .stack()
                .and_then(|stack| stack.lines().next().map(|line| line.trim().to_owned()))
                .unwrap_or_default(),
            _ => "the engine stopped".to_owned(),
        })
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    fn nothing() -> Canvas {
        serde_json::from_value(json!({ "nodes": [], "edges": [] })).unwrap()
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
    fn should_give_the_code_nothing_of_this_mac() {
        engine(MOST_TIME).unwrap().with(|engine| {
            for name in ["std", "os", "require", "process", "fetch", "setTimeout"] {
                let is: String = engine.eval(format!("typeof {name}")).unwrap();
                assert_eq!(is, "undefined", "{name}");
            }
        });
    }

    #[test]
    fn should_stop_what_takes_too_long_or_too_much() {
        let time = Duration::from_millis(200);
        let begin = Instant::now();
        engine(time).unwrap().with(|engine| {
            // It cannot go on by catching its own end either.
            let endless = "for (;;) { try { for (;;); } catch {} }";
            assert!(engine.eval::<(), _>(endless).is_err());
        });
        assert!(begin.elapsed() >= time && begin.elapsed() < MOST_TIME / 2);

        for code in [
            "const all = []; for (;;) all.push('x'.repeat(1e6) + all.length)",
            "const deeper = () => 1 + deeper(); deeper()",
        ] {
            engine(MOST_TIME).unwrap().with(|engine| {
                assert!(engine.eval::<(), _>(code).is_err(), "{code}");
                assert_eq!(engine.eval::<u32, _>("1 + 1").unwrap(), 2);
            });
        }
        assert!(begin.elapsed() < MOST_TIME, "it was not the time");
    }

    #[test]
    fn should_lay_out_the_largest_diagram() {
        let lines = (1..500).map(|to| format!("n{} --> n{to}\nn{} --> n{to}", to / 3, to / 7));
        let text = format!("flowchart TD\n{}", lines.collect::<Vec<_>>().join("\n"));

        let canvas = drawn(&nothing(), &text).unwrap();
        assert_eq!(canvas.nodes.as_slice().len(), 500);
    }
}
