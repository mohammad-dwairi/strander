use std::fs;

use serde_json::{Value, json};
use tauri::WebviewWindow;
use tauri::test::MockRuntime;

use crate::support::{app, app_with, call, files_chosen, logged, open, personal};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const PROJECT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const GOALS: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0";
const DOCUMENT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1";

fn goals(text: &str) -> Value {
    json!({"title": "Under 400 ms", "content": {"kind": "document", "text": text, "screens": "headings"}})
}

fn document() -> Value {
    json!({"title": "Raft in one page", "content": {"kind": "document", "text": "One leader.", "screens": "headings"}})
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
        "details": {"name": "Checkout speed", "description": "", "instructions": ""}, "colour": "blue", "isOpenToAi": true});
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
        json!({"id": GOALS, "folderId": null, "details": goals("")}),
    )
    .unwrap();
    assert_eq!(created["details"], goals(""));
    call(
        "create_item",
        json!({"id": DOCUMENT, "folderId": null, "details": document()}),
    )
    .unwrap();
    let change = json!({"id": GOALS, "revision": 1, "details": goals("Under 400 ms")});
    let changed = call("change_item", change.clone()).unwrap();
    assert_eq!(changed["revision"], 2);
    assert_eq!(call("read_item", json!({"id": GOALS})), Ok(changed));
    assert_eq!(
        call("change_item", change).unwrap_err()["code"],
        "item.changed"
    );

    let link = json!({"id": GOALS, "otherId": DOCUMENT});
    assert_eq!(call("link_items", link.clone()), Ok(Value::Null));
    let list = call("list_items", json!({})).unwrap();
    assert_eq!(list[0]["kind"], "document");
    assert_eq!(list[0]["linked"], json!([DOCUMENT]));
    assert_eq!(list[1]["linked"], json!([GOALS]));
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
    let personal = personal(&window);
    let args = json!({"workspaceId": personal, "projectId": null, "id": DOCUMENT, "folderId": null, "details": scratch});

    let created = call(&window, "create_item", json!({ "args": args })).unwrap();

    assert_eq!(created["projectId"], Value::Null);
    let list = |args: Value| call(&window, "list_items", json!({ "args": args }));
    let of_workspace = list(json!({"workspaceId": personal, "projectId": null})).unwrap();
    assert_eq!(of_workspace[0]["kind"], "scratch");
    assert_eq!(
        list(json!({"workspaceId": personal})).unwrap_err()["code"],
        "arguments.invalid"
    );
}

#[test]
fn should_refuse_what_its_kind_does_not_have_and_create_nothing() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    with_project(&window);
    let with = |pointer: &str, value: Value| {
        let mut details = goals("Under 400 ms");
        *details.pointer_mut(pointer).unwrap() = value;
        details
    };
    let mut styled = document();
    styled["content"]["colour"] = json!("red");
    for details in [
        with("/title", json!(" ")),
        with("/title", json!("x".repeat(121))),
        with("/content/kind", json!("plan")),
        with("/content/text", json!("x".repeat(50_001))),
        with("/content/screens", json!("slides")),
        styled,
    ] {
        let args = at(json!({"id": DOCUMENT, "folderId": null, "details": details}));

        let error = call(&window, "create_item", args).unwrap_err();

        assert_eq!(error["code"], "arguments.invalid", "{details}");
    }
    assert_eq!(call(&window, "list_items", at(json!({}))), Ok(json!([])));
}

#[test]
fn should_make_a_page_of_the_file_that_the_person_chooses() {
    let disk = tempfile::tempdir().unwrap();
    let file = disk.path().join("private-prices.html");
    let new = json!({"id": GOALS, "folderId": null});
    let import = |file: &std::path::Path| {
        let data = tempfile::tempdir().unwrap();
        let app = app_with(data.path(), None, files_chosen(vec![file.into()], None));
        let window = open(&app);
        with_project(&window);
        let answer = call(&window, "import_page", at(new.clone()));
        let kept = call(&window, "list_items", at(json!({}))).unwrap();
        (answer, kept.as_array().unwrap().len())
    };

    fs::write(&file, "<p>private-four</p>\r\n").unwrap();
    let (page, kept) = import(&file);
    let details = json!({"title": "private-prices",
        "content": {"kind": "page", "html": "<p>private-four</p>"}});
    assert_eq!((&page.unwrap()["details"], kept), (&details, 1));

    fs::write(&file, b"caf\xe9").unwrap();
    let (refused, kept) = import(&file);
    assert_eq!(
        (&refused.unwrap_err()["code"], kept),
        (&json!("page.no-text"), 0)
    );
    let (refused, _) = import(disk.path());
    assert_eq!(refused.unwrap_err()["code"], "page.unreadable");
    // Neither its name nor what is in it.
    let log = serde_json::to_string(&logged()).unwrap();
    assert!(!log.contains("private-"), "{log}");
}

#[test]
fn should_make_no_page_without_a_file_and_take_no_path_from_the_page() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    with_project(&window);

    let new = json!({"id": GOALS, "folderId": null});
    assert_eq!(call(&window, "import_page", at(new)), Ok(Value::Null));
    let named = json!({"id": GOALS, "folderId": null, "path": "/etc/hosts"});
    let refused = call(&window, "import_page", at(named)).unwrap_err();
    assert_eq!(refused["code"], "arguments.invalid");
}
