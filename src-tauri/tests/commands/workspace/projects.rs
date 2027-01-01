use serde_json::{Value, json};

use crate::support::{app, call, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const ID: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const GOLD: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea0";

fn details(name: &str) -> Value {
    json!({
        "name": name,
        "description": "Checkout answers in under 400 ms.\n\nThe rest can wait.",
        "instructions": "Start the title of a ticket with a verb.",
    })
}

#[test]
fn should_create_change_list_and_delete_a_project() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let call = |command: &str, args: Value| call(&window, command, json!({ "args": args }));

    let workspace = json!({"id": WORKSPACE, "name": "Acme"});
    call("create_workspace", workspace).unwrap();
    let created = call(
        "create_project",
        json!({"workspaceId": WORKSPACE, "id": ID, "details": details("Before"), "colour": "blue", "isOpenToAi": true}),
    )
    .unwrap();
    assert_eq!(created["id"], ID);
    assert_eq!(created["workspaceId"], WORKSPACE);
    assert_eq!(created["revision"], 1);
    assert_eq!(created["colour"], "blue");
    assert_eq!(created["details"], details("Before"));
    let gold = json!({"workspaceId": WORKSPACE, "id": GOLD, "details": details("Gold"), "colour": "gold", "isOpenToAi": true});
    assert_eq!(call("create_project", gold).unwrap()["colour"], "gold");
    let deletion = json!({"workspaceId": WORKSPACE, "id": GOLD, "revision": 1});
    call("delete_project", deletion).unwrap();

    let change = json!({
        "workspaceId": WORKSPACE,
        "id": ID,
        "revision": 1,
        "details": details("After"),
        "colour": "green",
    });
    let changed = call("change_project", change.clone()).unwrap();
    assert_eq!(changed["revision"], 2);
    assert_eq!(changed["colour"], "green");
    assert_eq!(
        call("list_projects", json!({"workspaceId": WORKSPACE})),
        Ok(json!([changed]))
    );
    assert_eq!(
        call("change_project", change).unwrap_err()["code"],
        "project.changed"
    );

    let deleted = call(
        "delete_project",
        json!({"workspaceId": WORKSPACE, "id": ID, "revision": 2}),
    );
    assert_eq!(deleted, Ok(Value::Null));
    assert_eq!(
        call("list_projects", json!({"workspaceId": WORKSPACE})),
        Ok(json!([]))
    );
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
    let workspace = json!({ "args": {"id": WORKSPACE, "name": "Acme"} });
    call(&window, "create_workspace", workspace).unwrap();
    for details in [
        with("/name", json!("  ")),
        with("/name", json!("x".repeat(81))),
        with("/description", json!("x".repeat(2001))),
        with("/description", json!("a\u{0}b")),
        with("/description", json!(null)),
        with("/instructions", json!("x".repeat(1001))),
        json!({"name": "Checkout speed", "description": "", "instructions": "", "goal": "Another field"}),
    ] {
        let args = json!({ "args": {"workspaceId": WORKSPACE, "id": ID, "details": details, "colour": "blue", "isOpenToAi": true} });

        let error = call(&window, "create_project", args).unwrap_err();

        assert_eq!(error["code"], "arguments.invalid", "{details}");
    }
    let list = call(
        &window,
        "list_projects",
        json!({ "args": {"workspaceId": WORKSPACE} }),
    );
    assert_eq!(list, Ok(json!([])));
}
