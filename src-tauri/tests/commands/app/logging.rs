use serde_json::{Value, json};

use crate::support::{app, call, logged, open};

fn page_lines(marker: &str) -> Vec<Value> {
    logged()
        .into_iter()
        .filter(|line| line["target"] == "page")
        .filter(|line| line["message"].as_str().is_some_and(|m| m.contains(marker)))
        .collect()
}

#[test]
fn should_write_a_line_from_the_page_at_its_level() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);

    let reply = call(
        &window,
        "write_log",
        json!({ "args": {"level": "warn", "message": "The list did not load\n{\"forged\": 1}"} }),
    );

    assert_eq!(reply, Ok(Value::Null));
    let lines = page_lines("The list did not load");
    assert_eq!(lines.len(), 1, "{lines:?}");
    assert_eq!(lines[0]["level"], "WARN");
    assert_eq!(
        lines[0]["message"],
        "The list did not load\n{\"forged\": 1}"
    );
}

#[test]
fn should_cut_a_flood_from_the_page_at_120_lines_a_minute() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);

    for line in 0..200 {
        let reply = call(
            &window,
            "write_log",
            json!({ "args": {"level": "info", "message": format!("flood line {line}")} }),
        );
        assert_eq!(reply, Ok(Value::Null), "line {line}");
    }

    let written = page_lines("flood line ");
    assert_eq!(written.len(), 120);
    assert_eq!(written[119]["message"], "flood line 119");
    assert_eq!(page_lines("too many lines").len(), 1);
}

#[test]
fn should_refuse_a_line_longer_than_2000_characters() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let line = |length: usize| json!({ "args": {"level": "info", "message": "é".repeat(length)} });

    let longest = call(&window, "write_log", line(2_000));
    let longer = call(&window, "write_log", line(2_001));

    assert_eq!(longest, Ok(Value::Null));
    assert_eq!(
        longer.expect_err("the line is refused")["code"],
        "arguments.invalid"
    );
}
