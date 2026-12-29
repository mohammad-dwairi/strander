use std::fs;

use serde_json::{Value, json};

use crate::support::{app, call, logged, open, personal};

const DOCUMENT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb1";

#[test]
fn should_ask_a_site_only_for_a_preview_and_keep_what_it_said() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let workspace = personal(&window);
    let call = |command: &str, more: Value| {
        let mut args = json!({"workspaceId": workspace, "projectId": null, "id": DOCUMENT});
        (args.as_object_mut().unwrap()).extend(more.as_object().unwrap().clone());
        call(&window, command, json!({ "args": args }))
    };
    let asked = || fs::read_to_string(folder.path().join("asked-site")).ok();
    let raft = json!({"address": "https://raft.example/hidden_way"});

    let missing = call("get_link_preview", raft.clone()).unwrap_err();
    assert_eq!(
        (missing["code"].as_str(), asked()),
        (Some("item.not-found"), None)
    );

    let text = "<!-- link: preview -->\n[Raft](https://raft.example/hidden_way)";
    let details = json!({"title": "Raft", "content": {"kind": "document", "text": text}});
    let made = call("create_item", json!({"folderId": null, "details": details})).unwrap();
    assert_eq!(made["details"]["content"]["text"], text);
    assert_eq!(call("read_link_preview", raft.clone()), Ok(Value::Null));
    assert_eq!(asked(), None, "nobody asked for a preview yet");

    let got = call("get_link_preview", raft.clone()).unwrap();
    assert_eq!(
        (&got["title"], &got["summary"], &got["picture"]),
        (&json!("Raft"), &Value::Null, &json!("/wAH"))
    );
    assert_eq!(asked().as_deref(), Some("https://raft.example/hidden_way"));
    assert_eq!(call("read_link_preview", raft), Ok(got));
    assert_eq!(call("read_item", json!({})).unwrap()["revision"], 1);

    let other = json!({"address": "https://other.example/"});
    let failed = call("get_link_preview", other.clone()).unwrap_err();
    assert_eq!(failed["code"], "web.unreachable");
    assert_eq!(call("read_link_preview", other), Ok(Value::Null));
    let said = logged().iter().map(Value::to_string).collect::<String>();
    assert!(!said.contains("hidden_way") && !said.contains("other.example"));
}

#[test]
fn should_open_only_a_page_of_the_web_in_the_browser() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let show = |address: &str| {
        call(
            &window,
            "open_web_page",
            json!({"args": {"address": address}}),
        )
    };
    let opened = || fs::read_to_string(folder.path().join("opened")).ok();

    for refused in [
        "",
        "-a Calculator",
        "/Applications",
        "file:///Applications",
        "javascript:alert(1)",
        "strander://item/1",
        "https://someone:secret@example.com",
    ] {
        let error = show(refused).unwrap_err();
        assert_eq!(error["code"], "arguments.invalid", "{refused}");
    }
    assert_eq!(opened(), None);

    show("https://example.com/a?b=c d").unwrap();
    assert_eq!(opened().as_deref(), Some("https://example.com/a?b=c%20d"));
}
