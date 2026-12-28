use serde_json::{Value, json};

use crate::support::{app, call, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const ANNOUNCEMENT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0";

#[test]
fn should_create_change_list_and_delete_an_announcement() {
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
    let details = json!({"title": "Code freeze", "text": "Only fixes"});

    let created = json!({"id": ANNOUNCEMENT, "details": details});
    let created = call("create_announcement", created).unwrap();
    assert_eq!(created["details"], details);
    assert_eq!(created["authorApp"], Value::Null);
    let details = json!({"title": "Code freeze", "text": ""});
    let change = json!({"id": ANNOUNCEMENT, "revision": 1, "details": details});
    let changed = call("change_announcement", change).unwrap();
    assert_eq!(changed["revision"], 2);
    assert_eq!(call("list_announcements", json!({})), Ok(json!([changed])));

    let late = json!({"id": ANNOUNCEMENT, "revision": 1});
    let refusal = call("delete_announcement", late).unwrap_err();
    assert_eq!(refusal["code"], "announcement.changed");
    let deletion = json!({"id": ANNOUNCEMENT, "revision": 2});
    call("delete_announcement", deletion).unwrap();

    assert_eq!(call("list_announcements", json!({})), Ok(json!([])));
}
