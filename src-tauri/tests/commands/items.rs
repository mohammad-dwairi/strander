use serde_json::json;

use super::*;

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const PROJECT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const PLAN: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0";
const DOCUMENT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1";

fn plan(goal: &str) -> Value {
    json!({"title": "Under 400 ms", "content": {
        "kind": "plan", "goal": goal, "approach": "Ask once.",
        "decisions": [{"title": "Send receipts later", "why": "Nobody waits", "insteadOf": ""}],
        "steps": ["Keep the connection warm"], "openQuestions": "",
    }})
}

fn document() -> Value {
    json!({"title": "Raft in one page", "content": {"kind": "document", "text": "One leader."}})
}

/// The arguments of a command on something in the project.
fn at(more: Value) -> Value {
    let mut args = json!({"workspaceId": WORKSPACE, "projectId": PROJECT});
    let fields = args.as_object_mut().unwrap();
    fields.extend(more.as_object().unwrap().clone());
    json!({ "args": args })
}

fn with_project(window: &WebviewWindow<MockRuntime>) {
    let workspace = json!({"id": WORKSPACE, "name": "Acme"});
    call(window, "create_workspace", json!({ "args": workspace })).unwrap();
    let project = json!({"workspaceId": WORKSPACE, "id": PROJECT,
        "details": {"name": "Checkout speed", "description": ""}});
    call(window, "create_project", json!({ "args": project })).unwrap();
}

#[test]
fn should_create_change_link_list_and_delete_items() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    with_project(&window);
    let call = |command: &str, args: Value| call(&window, command, at(args));

    let created = call(
        "create_item",
        json!({"id": PLAN, "folderId": null, "details": plan("")}),
    )
    .unwrap();
    assert_eq!(created["details"], plan(""));
    assert_eq!(
        created["format"],
        json!([
            {"section": "goal", "state": "empty"},
            {"section": "approach", "state": "written"},
            {"section": "decisions", "state": "written"},
            {"section": "steps", "state": "written"},
            {"section": "openQuestions", "state": "empty"},
        ])
    );
    call(
        "create_item",
        json!({"id": DOCUMENT, "folderId": null, "details": document()}),
    )
    .unwrap();
    let change = json!({"id": PLAN, "revision": 1, "details": plan("Under 400 ms")});
    let changed = call("change_item", change.clone()).unwrap();
    assert_eq!(changed["revision"], 2);
    assert_eq!(call("read_item", json!({"id": PLAN})), Ok(changed));
    assert_eq!(
        call("change_item", change).unwrap_err()["code"],
        "item.changed"
    );

    let link = json!({"id": PLAN, "otherId": DOCUMENT});
    assert_eq!(call("link_items", link.clone()), Ok(Value::Null));
    let list = call("list_items", json!({})).unwrap();
    assert_eq!(list[0]["kind"], "plan");
    assert_eq!(list[0]["linked"], json!([DOCUMENT]));
    assert_eq!(list[1]["linked"], json!([PLAN]));
    assert_eq!(call("unlink_items", link), Ok(Value::Null));

    let deletion = json!({"id": DOCUMENT, "revision": 1});
    assert_eq!(call("delete_item", deletion), Ok(Value::Null));
    let left = call("list_items", json!({})).unwrap();
    assert_eq!(left.as_array().unwrap().len(), 1);
    assert_eq!(left[0]["linked"], json!([]));
}

#[test]
fn should_reach_the_workspace_itself_only_when_the_page_says_so() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    with_project(&window);
    let scratch = json!({"title": "Ask Lina", "content": {"kind": "scratch", "text": "Ask Lina"}});
    let args = json!({"workspaceId": WORKSPACE, "projectId": null, "id": DOCUMENT, "folderId": null, "details": scratch});

    let created = call(&window, "create_item", json!({ "args": args })).unwrap();

    assert_eq!(created["projectId"], Value::Null);
    let list = |args: Value| call(&window, "list_items", json!({ "args": args }));
    let of_workspace = list(json!({"workspaceId": WORKSPACE, "projectId": null})).unwrap();
    assert_eq!(of_workspace[0]["kind"], "scratch");
    assert_eq!(
        list(json!({"workspaceId": WORKSPACE})).unwrap_err()["code"],
        "arguments.invalid"
    );
}

#[test]
fn should_refuse_what_is_not_in_the_house_format_and_create_nothing() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    with_project(&window);
    let with = |pointer: &str, value: Value| {
        let mut details = plan("Under 400 ms");
        *details.pointer_mut(pointer).unwrap() = value;
        details
    };
    let mut styled = document();
    styled["content"]["colour"] = json!("red");
    for details in [
        with("/title", json!(" ")),
        with("/title", json!("x".repeat(121))),
        with("/content/kind", json!("document")),
        with("/content/goal", json!("x".repeat(10_001))),
        with("/content/steps", json!(["One\nTwo"])),
        with("/content/steps", json!(vec!["Step"; 101])),
        with("/content/decisions/0", json!({"title": "No reason"})),
        styled,
    ] {
        let args = at(json!({"id": DOCUMENT, "folderId": null, "details": details}));

        let error = call(&window, "create_item", args).unwrap_err();

        assert_eq!(error["code"], "arguments.invalid", "{details}");
    }
    assert_eq!(call(&window, "list_items", at(json!({}))), Ok(json!([])));
}
