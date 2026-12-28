use serde_json::{Value, json};

use crate::code::codebase::with_project;
use crate::support::{app, call, logged, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const PROJECT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const TRACKER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00";
const EPIC: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10";
const STORY: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f11";
const CRITERION: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f20";

/// The arguments of a command on something in the tracker.
fn of_tracker(more: Value) -> Value {
    let mut args = more;
    args["tracker"] = json!({"workspaceId": WORKSPACE, "projectId": PROJECT, "id": TRACKER});
    json!({ "args": args })
}

fn new(id: &str, kind: &str, properties: Value) -> Value {
    json!({"id": id, "start": {"kind": kind, "title": "a private title", "partOf": null},
        "properties": properties, "spot": {"beforeId": null}})
}

#[test]
fn should_create_a_tracker_plan_a_ticket_and_finish_its_sprint() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    with_project(&window);
    let call = |command: &str, args: Value| call(&window, command, of_tracker(args));
    let details = json!({"name": "Work", "usesSprints": true});
    let created = call("create_tracker", json!({"key": "PAY", "details": details})).unwrap();
    assert_eq!(created["key"], "PAY");
    let board = call("read_board", json!({})).unwrap();
    assert_eq!(board["tracker"], created);
    let sprint = &board["sprints"][0];
    assert_eq!(
        (&sprint["number"], &sprint["state"]),
        (&json!(1), &json!("planned"))
    );

    call("create_ticket", new(EPIC, "epic", json!([]))).unwrap();
    let choices =
        json!([{"name": "epic", "value": EPIC}, {"name": "sprint", "value": sprint["id"]}]);
    let story = call("create_ticket", new(STORY, "story", choices)).unwrap();
    assert_eq!(story["summary"]["number"], 2);
    let done = &created["columns"][3];
    assert_eq!(done["meaning"], "done");
    let to_done = json!([{"name": "column", "value": done["id"]}]);
    let args = json!({"id": STORY, "properties": to_done, "spot": {"beforeId": EPIC}});
    let moved = call("arrange_ticket", args).unwrap();
    assert_eq!(moved["summary"]["columnId"], done["id"]);
    let criterion = json!({"ticketId": STORY, "id": CRITERION, "text": "One request"});
    let ticket = call("add_criterion", criterion).unwrap();
    assert_eq!(ticket["criteria"][0]["isDone"], false);

    let start = json!({"id": sprint["id"], "revision": 1, "details": sprint["details"]});
    call("start_sprint", start.clone()).unwrap();
    assert_eq!(
        call("start_sprint", start).unwrap_err()["code"],
        "sprint.changed"
    );
    let finished = call("finish_sprint", json!({"id": sprint["id"], "nextId": null})).unwrap();
    assert_eq!(finished["result"]["ticketsDone"], 1);
    let board = call("read_board", json!({})).unwrap();
    assert_eq!(board["tickets"][0]["id"], STORY);
    assert!(
        !logged()
            .iter()
            .any(|line| line.to_string().contains("a private title"))
    );
}

#[test]
fn should_refuse_choices_that_are_none_and_more_than_there_are() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    with_project(&window);
    let details = json!({"name": "Work", "usesSprints": false});
    let args = json!({"key": "PAY", "details": details});
    call(&window, "create_tracker", of_tracker(args)).unwrap();
    let points = json!({"name": "points", "value": 3});
    for properties in [
        json!([{"name": "number", "value": 7}]),
        json!([{"name": "points", "value": "3"}]),
        json!(vec![points; 9]),
    ] {
        let args = of_tracker(new(STORY, "task", properties.clone()));
        let refusal = call(&window, "create_ticket", args).unwrap_err();
        assert_eq!(refusal["kind"], "input", "{properties}");
    }
    let sprint = json!([{"name": "sprint", "value": EPIC}]);
    let args = of_tracker(new(STORY, "task", sprint));
    let refusal = call(&window, "create_ticket", args).unwrap_err();
    assert_eq!(refusal["code"], "sprint.not-found");
}
