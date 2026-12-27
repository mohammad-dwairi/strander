use serde_json::json;

use super::*;

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const SCRATCH: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed1";

#[test]
fn should_pin_something_to_home_and_take_it_from_there() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let workspace = json!({"id": WORKSPACE, "name": "Acme"});
    call(&window, "create_workspace", json!({ "args": workspace })).unwrap();
    let call = |command: &str, more: Value| {
        let mut args = json!({"workspaceId": WORKSPACE, "projectId": null});
        let fields = args.as_object_mut().unwrap();
        fields.extend(more.as_object().unwrap().clone());
        call(&window, command, json!({ "args": args }))
    };
    let details = json!({"title": "Ideas", "content": {"kind": "scratch", "text": ""}});
    let scratch = json!({"id": SCRATCH, "folderId": null, "details": details});
    call("create_item", scratch).unwrap();
    let pin =
        |page: &str, is_pinned: bool| json!({"id": SCRATCH, "page": page, "isPinned": is_pinned});

    assert_eq!(call("set_pin", pin("home", true)), Ok(Value::Null));

    let pinned = json!({"id": SCRATCH, "projectId": null, "kind": "scratch", "title": "Ideas"});
    assert_eq!(call("list_pins", json!({})), Ok(json!([pinned])));
    let refusal = call("set_pin", pin("project", true)).unwrap_err();
    assert_eq!(refusal["code"], "project.not-found");
    call("set_pin", pin("home", false)).unwrap();
    assert_eq!(call("list_pins", json!({})), Ok(json!([])));
}
