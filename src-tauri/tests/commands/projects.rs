use serde_json::json;

use super::*;

const ID: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";

fn details(name: &str) -> Value {
    json!({
        "name": name,
        "goal": {
            "statement": "Checkout answers in under 400 ms",
            "measure": {"start": 940.0, "current": 610.0, "target": 400.0, "unit": "ms"},
        },
    })
}

#[test]
fn should_create_change_list_and_delete_a_project() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let call = |command: &str, args: Value| call(&window, command, json!({ "args": args }));

    let created = call(
        "create_project",
        json!({"id": ID, "details": details("Before")}),
    )
    .unwrap();
    assert_eq!(created["id"], ID);
    assert_eq!(created["revision"], 1);
    assert_eq!(created["colour"], "teal");
    assert_eq!(created["details"], details("Before"));

    let change = json!({"id": ID, "revision": 1, "details": details("After")});
    let changed = call("change_project", change.clone()).unwrap();
    assert_eq!(changed["revision"], 2);
    assert_eq!(call("list_projects", json!({})), Ok(json!([changed])));
    assert_eq!(
        call("change_project", change).unwrap_err()["code"],
        "project.changed"
    );

    let deleted = call("delete_project", json!({"id": ID, "revision": 2}));
    assert_eq!(deleted, Ok(Value::Null));
    assert_eq!(call("list_projects", json!({})), Ok(json!([])));
}

#[test]
fn should_refuse_details_that_break_a_rule_and_create_nothing() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let with = |pointer: &str, value: Value| {
        let mut details = details("Checkout speed");
        *details.pointer_mut(pointer).unwrap() = value;
        details
    };
    for details in [
        with("/name", json!("  ")),
        with("/name", json!("x".repeat(81))),
        with("/goal/statement", json!("")),
        with("/goal/statement", json!("x".repeat(201))),
        with("/goal/measure/target", json!(940)),
        with("/goal/measure/unit", json!("x".repeat(41))),
        with(
            "/goal/measure",
            json!({"start": 1, "current": 1, "target": 2, "unit": null, "more": 1}),
        ),
        with(
            "/goal",
            json!({"statement": "A goal", "measure": null, "second": "Another goal"}),
        ),
    ] {
        let args = json!({ "args": {"id": ID, "details": details} });

        let error = call(&window, "create_project", args).unwrap_err();

        assert_eq!(error["code"], "arguments.invalid", "{details}");
    }
    let list = call(&window, "list_projects", json!({ "args": {} }));
    assert_eq!(list, Ok(json!([])));
}
