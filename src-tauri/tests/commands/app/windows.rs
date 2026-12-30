use std::sync::Arc;

use serde_json::{Value, json};
use strander_core::terminals::Terminals;
use tauri::test::MockRuntime;
use tauri::{App, Manager, WebviewWindow};

use crate::support::{app, call, open};

const TERMINAL: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef2";

fn start() -> Value {
    json!({
        "workspaceId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00",
        "projectId": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f",
        "tabId": "tracker:0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00",
        "codebaseId": null,
    })
}

fn open_beside(
    app: &App<MockRuntime>,
    window: &WebviewWindow<MockRuntime>,
    label: &str,
) -> WebviewWindow<MockRuntime> {
    let reply = call(window, "open_window", json!({ "args": start() }));
    assert_eq!(reply, Ok(Value::Null));
    app.get_webview_window(label).expect("the window is there")
}

fn news(window: &WebviewWindow<MockRuntime>) -> Value {
    call(window, "watch_window", json!({ "args": { "version": 0 } })).unwrap()
}

#[test]
fn should_open_windows_that_may_do_the_same_as_the_first() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let first = open(&app);
    assert_eq!(news(&first)["isAlone"], true);

    let second = open_beside(&app, &first, "window-2");
    open_beside(&app, &second, "window-3");

    let [here, there] = [&first, &second]
        .map(|window| call(window, "list_workspaces", json!({ "args": {} })).unwrap());
    assert_eq!(there, here);
    assert_eq!(news(&first)["isAlone"], false);
}

#[test]
fn should_tell_the_other_windows_of_a_change() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let first = open(&app);
    let second = open_beside(&app, &first, "window-2");

    let reply = call(&second, "tell_windows", json!({ "args": {} }));

    assert_eq!(reply, Ok(Value::Null));
    assert_eq!(news(&first)["changes"], 1);
    assert_eq!(news(&second)["changes"], 0);
}

#[test]
fn should_lead_to_the_window_of_a_workspace_or_to_home() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let first = open(&app);
    let second = open_beside(&app, &first, "window-2");
    let acme = &start()["workspaceId"];
    let scratch = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8eb0";
    let find = |workspace: &Value, item: Value| {
        let args = json!({ "args": { "workspaceId": workspace, "itemId": item } });
        call(&second, "find_window", args).unwrap()
    };
    assert_eq!(find(acme, Value::Null), false);

    let args = json!({ "args": { "workspaceId": acme } });
    assert_eq!(call(&second, "note_window", args), Ok(Value::Null));

    assert_eq!(find(acme, Value::Null), true);
    assert_eq!(news(&second)["shows"], Value::Null);
    assert_eq!(find(&Value::Null, json!(scratch)), true);
    assert_eq!(
        news(&first)["shows"],
        json!({ "is": "home", "id": scratch })
    );
}

#[test]
fn should_refuse_a_start_that_is_none() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    for (field, value) in [
        ("workspaceId", json!("../..")),
        ("projectId", json!("https://example.com")),
        ("codebaseId", json!("/")),
        ("tabId", json!("two\nlines")),
        ("tabId", json!("a".repeat(5_001))),
        ("address", json!("https://example.com")),
    ] {
        let mut args = start();
        args[field] = value;

        let reply = call(&window, "open_window", json!({ "args": args }));

        assert_eq!(reply.unwrap_err()["code"], "arguments.invalid", "{field}");
    }
}

#[test]
fn should_give_each_window_terminals_of_its_own() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let first = open(&app);
    let second = open_beside(&app, &first, "window-2");
    let args =
        json!({ "args": { "id": TERMINAL, "columns": 80, "rows": 24, "start": { "in": "home" } } });
    call(&second, "open_terminal", args).unwrap();
    let resize = || {
        let args = json!({ "args": { "id": TERMINAL, "columns": 90, "rows": 24 } });
        call(&first, "resize_terminal", args)
    };

    let terminals = app.state::<Arc<Terminals>>();
    terminals.close_all_of("main");
    assert_eq!(resize(), Ok(Value::Null));
    terminals.close_all_of("window-2");

    assert_eq!(resize().unwrap_err()["code"], "terminal.not-found");
}

#[test]
fn should_open_the_windows_again_that_were_open_at_the_end() {
    let folder = tempfile::tempdir().unwrap();
    {
        let app = app(folder.path());
        let first = open(&app);
        open_beside(&app, &first, "window-2");
        let third = open_beside(&app, &first, "window-3");
        // The person closes this one, and then the app ends.
        assert_eq!(
            call(&third, "end_window", json!({ "args": {} })),
            Ok(Value::Null)
        );
    }

    let app = app(folder.path());
    open(&app);

    let mut labels: Vec<_> = app.webview_windows().into_keys().collect();
    labels.sort();
    assert_eq!(labels, ["main", "window-2"]);
}
