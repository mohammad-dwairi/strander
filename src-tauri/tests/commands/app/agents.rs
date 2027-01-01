use serde_json::{Value, json};

use crate::support::{app, app_with, call, files_chosen, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const ITEM: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0";

fn document(text: &str) -> Value {
    let content = json!({"kind": "document", "text": text, "screens": "headings"});
    json!({"title": "Where the time goes", "content": content})
}

#[test]
fn should_let_the_page_turn_ai_access_on_and_allow_nobody_who_did_not_ask() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let call = |command: &str, args: Value| call(&window, command, json!({ "args": args }));

    let first = call("watch_agents", json!({"version": 0})).unwrap();
    assert_eq!(first["isOn"], false);

    let on = call("turn_agent_access", json!({"isOn": true})).unwrap();

    assert_eq!(on["isOn"], true);
    assert_eq!(
        on["commands"]["other"],
        "/Applications/Strander.app/Contents/MacOS/strander-mcp"
    );
    let decided = json!({"app": "Claude Code", "isAllowed": true});
    assert_eq!(call("decide_agent", decided).unwrap()["allowed"], json!([]));
    assert_eq!(
        call("turn_agent_access", json!({"isOn": false})).unwrap()["isOn"],
        false
    );
}

#[test]
fn should_let_the_page_open_and_close_projects_to_ai() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let call = |command: &str, args: Value| call(&window, command, json!({ "args": args }));
    call("create_workspace", json!({"id": WORKSPACE, "name": "Acme"})).unwrap();
    call(
        "create_project",
        json!({"workspaceId": WORKSPACE, "id": ITEM, "details": {"name": "Shop", "description": "", "instructions": ""},
            "colour": "blue", "isOpenToAi": false}),
    )
    .unwrap();
    let place = |project: Value, is_open: bool| json!({"workspaceId": WORKSPACE, "projectId": project, "isOpen": is_open});

    let first = call("read_ai_access", json!({})).unwrap();
    assert_eq!(first["opensNew"], true);
    assert_eq!(first["places"][1], place(Value::Null, true));
    assert_eq!(first["places"][2], place(json!(ITEM), false));

    let places = json!([{"workspaceId": WORKSPACE, "projectId": ITEM}]);
    let opened = call("open_to_ai", json!({"places": places, "isOpen": true})).unwrap();
    assert_eq!(opened["places"][2], place(json!(ITEM), true));
    let later = call("open_new_to_ai", json!({"isOpen": false})).unwrap();
    assert_eq!(later["opensNew"], false);
    assert_eq!(call("read_ai_access", json!({})).unwrap(), later);
}

#[test]
fn should_give_the_extension_to_an_app_or_save_it_where_the_person_says() {
    let folder = tempfile::tempdir().unwrap();
    let place = tempfile::tempdir().unwrap();
    let files = files_chosen(vec![], Some(place.path().into()));
    let app = app_with(folder.path(), None, files);
    let window = open(&app);
    let call = |command: &str| call(&window, command, json!({ "args": {} }));

    // Twice, because the one from the last time is still there.
    for _ in 0..2 {
        assert_eq!(call("open_extension").unwrap_err()["code"], "agents.no-app");
    }
    assert_eq!(call("save_extension").unwrap(), true);

    let given = std::fs::read(folder.path().join("opened-extension/strander.mcpb")).unwrap();
    let saved = std::fs::read(place.path().join("strander.mcpb")).unwrap();
    assert_eq!(given, saved);
    assert!(given.starts_with(b"PK"));
    // Neither lets an app connect: that is asked for by itself.
    assert_eq!(
        crate::support::call(&window, "watch_agents", json!({"args": {"version": 0}})).unwrap()["isOn"],
        false
    );
}

#[test]
fn should_tell_what_was_done_and_take_it_back() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let call = |command: &str, args: Value| call(&window, command, json!({ "args": args }));
    call("create_workspace", json!({"id": WORKSPACE, "name": "Acme"})).unwrap();
    let here = json!({"workspaceId": WORKSPACE, "projectId": null});
    let at = |more: Value| {
        let mut args = here.clone();
        let fields = args.as_object_mut().unwrap();
        fields.extend(more.as_object().unwrap().clone());
        args
    };
    call(
        "create_item",
        at(json!({"id": ITEM, "folderId": null, "details": document("One.")})),
    )
    .unwrap();
    call(
        "change_item",
        at(json!({"id": ITEM, "revision": 1, "details": document("Two.")})),
    )
    .unwrap();

    let done = call("list_activity", here.clone()).unwrap();

    assert_eq!(done[0]["did"], json!({"do": "change", "parts": ["text"]}));
    assert_eq!(done[0]["app"], Value::Null);
    let change = json!({"workspaceId": WORKSPACE, "id": done[0]["id"]});
    let read = call("read_change", change.clone()).unwrap();
    assert_eq!(read["states"]["before"], document("One."));
    call("undo_change", change.clone()).unwrap();
    let item = call("read_item", at(json!({"id": ITEM}))).unwrap();
    assert_eq!(item["details"], document("One."));
    let again = call("undo_change", change).unwrap_err();
    assert_eq!(again["code"], "change.undone");
}
