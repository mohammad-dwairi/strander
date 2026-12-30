use serde_json::{Value, json};

use crate::support::{app, call, open, personal};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const FOLDER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec0";
const INNER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ec1";
const DOCUMENT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1";

#[test]
fn should_create_rename_move_and_delete_folders_and_put_items_in_them() {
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

    let new = |id, name| json!({"id": id, "parentId": null, "name": name});
    call("create_folder", new(FOLDER, "Payments")).unwrap();
    call("create_folder", new(INNER, "API")).unwrap();
    let details = json!({"title": "Raft", "content": {"kind": "document", "text": "", "screens": "headings"}});
    let document = json!({"id": DOCUMENT, "folderId": INNER, "details": details});
    assert_eq!(
        call("create_item", document).unwrap()["folderId"],
        json!(INNER)
    );

    let change = json!({"id": INNER, "revision": 1, "name": "Endpoints"});
    let renamed = call("change_folder", change.clone()).unwrap();
    assert_eq!(renamed["name"], "Endpoints");
    assert_eq!(
        call("change_folder", change).unwrap_err()["code"],
        "folder.changed"
    );
    let into = |id, parent: &str| json!({"id": id, "parentId": parent, "beforeId": null});
    assert_eq!(call("move_folder", into(INNER, FOLDER)), Ok(Value::Null));
    assert_eq!(
        call("move_folder", into(FOLDER, INNER)).unwrap_err()["code"],
        "folder.in-itself"
    );
    let list = call("list_folders", json!({})).unwrap();
    assert_eq!(list[1]["parentId"], json!(FOLDER));

    let deletion = json!({"id": INNER, "revision": 2});
    assert_eq!(call("delete_folder", deletion), Ok(Value::Null));
    let items = call("list_items", json!({})).unwrap();
    assert_eq!(items[0]["folderId"], json!(FOLDER));
    let out = json!({"id": DOCUMENT, "folderId": null, "beforeId": FOLDER});
    assert_eq!(call("move_item", out), Ok(Value::Null));
    assert_eq!(
        call("list_items", json!({})).unwrap()[0]["folderId"],
        Value::Null
    );
    let place = |list: &str| call(list, json!({})).unwrap()[0]["place"].as_u64();
    assert!(place("list_items") < place("list_folders"));
    assert_eq!(call("sort_folder", json!({"id": null})), Ok(Value::Null));
    assert!(place("list_items") > place("list_folders"));
}

#[test]
fn should_take_the_top_level_only_when_the_page_says_so() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let place = json!({"workspaceId": WORKSPACE, "projectId": null, "id": FOLDER});
    for (command, more) in [
        ("create_folder", json!({"name": "Payments"})),
        ("create_folder", json!({"name": " ", "parentId": null})),
        ("move_folder", json!({"beforeId": null})),
        ("move_folder", json!({"parentId": null})),
        ("move_item", json!({"beforeId": null})),
        ("move_item", json!({"folderId": null})),
    ] {
        let mut args = place.clone();
        let fields = args.as_object_mut().unwrap();
        fields.extend(more.as_object().unwrap().clone());

        let error = call(&window, command, json!({ "args": args })).unwrap_err();

        assert_eq!(error["code"], "arguments.invalid", "{command} {more}");
    }
}

#[test]
fn should_move_a_folder_with_what_is_in_it_to_another_workspace() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let workspace = json!({"id": WORKSPACE, "name": "Acme"});
    call(&window, "create_workspace", json!({ "args": workspace })).unwrap();
    let (personal, acme) = (personal(&window), json!(WORKSPACE));
    let at = |place: &Value, command: &str, more: Value| {
        let mut args = json!({"workspaceId": place, "projectId": null});
        let fields = args.as_object_mut().unwrap();
        fields.extend(more.as_object().unwrap().clone());
        call(&window, command, json!({ "args": args }))
    };
    let new = json!({"id": FOLDER, "parentId": null, "name": "Reviews"});
    at(&personal, "create_folder", new).unwrap();
    let details = json!({"title": "Raft", "content": {"kind": "document", "text": "", "screens": "headings"}});
    let document = json!({"id": DOCUMENT, "folderId": FOLDER, "details": details});
    at(&personal, "create_item", document).unwrap();

    let to = json!({"workspaceId": WORKSPACE, "projectId": null, "folderId": null});
    let moved = at(&personal, "move_elsewhere", json!({"id": FOLDER, "to": to}));

    assert_eq!(moved, Ok(Value::Null));
    assert_eq!(at(&personal, "list_items", json!({})), Ok(json!([])));
    let folders = at(&acme, "list_folders", json!({})).unwrap();
    assert_eq!(folders[0]["id"], FOLDER);
    let items = at(&acme, "list_items", json!({})).unwrap();
    assert_eq!(items[0]["folderId"], FOLDER);
}
