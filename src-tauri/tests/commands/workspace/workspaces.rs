use serde_json::{Value, json};

use crate::support::{app, call, open};

const ID: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";

#[test]
fn should_create_rename_and_list_a_workspace() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let call = |command: &str, args: Value| call(&window, command, json!({ "args": args }));

    let created = call("create_workspace", json!({"id": ID, "name": " Acme "})).unwrap();
    assert_eq!(created["id"], ID);
    assert_eq!(created["revision"], 1);
    assert_eq!(created["name"], "Acme");

    let change = json!({"id": ID, "revision": 1, "name": "Acme Labs", "initials": "AL"});
    let changed = call("change_workspace", change.clone()).unwrap();
    assert_eq!(changed["revision"], 2);
    assert_eq!(
        (&created["initials"], &changed["initials"]),
        (&Value::Null, &json!("AL"))
    );
    // Personal is there without anybody creating it, before all others.
    let all = call("list_workspaces", json!({})).unwrap();
    assert_eq!(all[0]["isPersonal"], true);
    assert_eq!(all[0]["name"], "Personal");
    assert_eq!(all[1], changed);
    assert_eq!(all.as_array().unwrap().len(), 2);
    let other = json!({"id": all[0]["id"], "revision": 1, "name": "Mine"});
    assert_eq!(
        call("change_workspace", other).unwrap_err()["code"],
        "workspace.personal"
    );
    assert_eq!(
        call("read_last_saved", json!({"workspaceId": ID})),
        Ok(json!({"at": null}))
    );
    assert_eq!(
        call("change_workspace", change).unwrap_err()["code"],
        "workspace.changed"
    );
    assert_eq!(
        call("create_workspace", json!({"id": ID, "name": ""})).unwrap_err()["code"],
        "arguments.invalid"
    );
    let three = json!({"id": ID, "name": "Acme", "initials": "ABC"});
    assert_eq!(
        call("create_workspace", three).unwrap_err()["code"],
        "arguments.invalid"
    );
}
