use serde_json::{Map, Value, json};

use crate::every_command::COMMANDS;
use crate::support::{app, call, open};

/// Calls a command must refuse, each with the mistake it holds.
fn bad_calls(valid: &Map<String, Value>) -> Vec<(String, Value)> {
    let oversized = json!("x".repeat(1 << 20));
    let with = |field: &str, value: &Value| {
        let mut args = valid.clone();
        args.insert(field.into(), value.clone());
        json!({ "args": args })
    };

    let mut calls = vec![
        ("no arguments".to_owned(), json!({})),
        (
            "arguments that are not an object".into(),
            json!({ "args": 7 }),
        ),
        ("arguments as a text".into(), json!({ "args": "name" })),
        (
            "arguments as a list of the fields in order".into(),
            json!({ "args": valid.values().collect::<Vec<_>>() }),
        ),
        ("an unknown field".into(), with("unknown", &json!(true))),
        (
            "an oversized unknown field".into(),
            with("unknown", &oversized),
        ),
    ];
    if valid.contains_key("projectId") {
        // Such a call would be about the workspace itself.
        let mut args = valid.clone();
        args.remove("projectId");
        calls.push((
            "a project that was forgotten".into(),
            json!({ "args": args }),
        ));
    }
    let ids = (valid.iter()).filter_map(|(field, value)| Some((field, value.as_str()?)));
    for (field, id) in ids.filter(|(_, text)| uuid::Uuid::try_parse(text).is_ok()) {
        let of_version_4 = json!(id.replace("-7", "-4"));
        calls.push((
            format!("{field} in capitals"),
            with(field, &json!(id.to_uppercase())),
        ));
        calls.push((
            format!("{field} of another version"),
            with(field, &of_version_4),
        ));
    }
    for (field, value) in valid {
        let of_another_type = if value.is_number() {
            json!("7")
        } else {
            json!(7)
        };
        // A file with code can be larger than anything else that is written.
        let oversized = if field == "text" {
            &json!("x".repeat(3 << 20))
        } else {
            &oversized
        };
        calls.push((format!("{field} oversized"), with(field, oversized)));
        calls.push((
            format!("{field} of the wrong type"),
            with(field, &of_another_type),
        ));
    }
    calls
}

#[test]
fn should_answer_bad_arguments_with_an_input_error() {
    for command in COMMANDS {
        let folder = tempfile::tempdir().unwrap();
        let app = app(folder.path());
        let window = open(&app);
        let valid: Map<String, Value> = serde_json::from_str(command.valid_args).unwrap();

        for (mistake, body) in bad_calls(&valid) {
            let reply = call(&window, command.name, body);

            let error = reply.expect_err(&format!("{} with {mistake}", command.name));
            assert_eq!(
                error["kind"], "input",
                "{} with {mistake}: {error}",
                command.name
            );
            assert_eq!(error["code"], "arguments.invalid");
        }
    }
}

#[test]
fn should_ignore_a_key_beside_the_arguments() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);

    let reply = call(
        &window,
        "list_workspaces",
        json!({ "args": {}, "other": true }),
    );

    assert!(reply.is_ok(), "{reply:?}");
}
