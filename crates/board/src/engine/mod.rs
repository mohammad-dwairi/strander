//! The engine that runs the page's code, `board.js`, which `pnpm board` writes. It has the language and nothing else.

use std::time::{Duration, Instant};

use rquickjs::{CatchResultExt, Context, Ctx, Function, Runtime};
use strander_core::foundation::values::Id;

const CODE: &str = include_str!("board.js");
/// What the largest canvas needs is less than half of these.
const MOST_MEMORY: usize = 256 * 1024 * 1024;
pub(super) const MOST_TIME: Duration = Duration::from_secs(20);
/// Less than what a thread has.
const MOST_STACK: usize = 1024 * 1024;

/// The engine with its limits: it stops by itself after `time`.
pub(super) fn engine(time: Duration) -> rquickjs::Result<Context> {
    let runtime = Runtime::new()?;
    runtime.set_memory_limit(MOST_MEMORY);
    runtime.set_max_stack_size(MOST_STACK);
    let end = Instant::now() + time;
    runtime.set_interrupt_handler(Some(Box::new(move || Instant::now() > end)));
    Context::full(&runtime)
}

pub(super) fn run(engine: &Ctx<'_>, [canvas, changes]: [String; 2]) -> Result<String, String> {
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
    use super::*;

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
}
