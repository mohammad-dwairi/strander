use serde_json::{Value, json};
use tauri::WebviewUrl;

use crate::every_command::COMMANDS;
use crate::support::{app, call, is_refused, open};

#[test]
fn should_answer_each_command_from_the_main_window() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    // Each is called on an app without a workspace, so the one that makes it is the last.
    let (last, others): (Vec<_>, Vec<_>) =
        (COMMANDS.iter().rev()).partition(|command| command.name == "create_workspace");
    for command in others.into_iter().chain(last) {
        let args: Value = serde_json::from_str(command.valid_args).unwrap();

        let reply = call(&window, command.name, json!({ "args": args }));

        let code = reply.as_ref().err().map(|error| error["code"].clone());
        assert_eq!(
            code,
            command.fails_with.map(Value::from),
            "{}: {reply:?}",
            command.name
        );
    }
}

#[test]
#[expect(
    clippy::disallowed_methods,
    reason = "the test needs a window that the app would never create"
)]
fn should_refuse_every_command_from_a_window_without_a_capability() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let other = tauri::WebviewWindowBuilder::new(&app, "other", WebviewUrl::default())
        .build()
        .unwrap();
    for command in COMMANDS {
        let args: Value = serde_json::from_str(command.valid_args).unwrap();

        let reply = call(&other, command.name, json!({ "args": args }));

        assert!(is_refused(&reply), "{}: {reply:?}", command.name);
    }
}

#[test]
fn should_refuse_what_tauri_and_its_plugins_offer_beside_the_grants() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    for command in [
        "plugin:window|create",
        "plugin:webview|create_webview",
        "plugin:webview|create_webview_window",
        "plugin:event|listen",
        "plugin:event|unlisten",
        "plugin:event|emit",
        "plugin:event|emit_to",
        "plugin:window-state|save_window_state",
        "plugin:window-state|restore_state",
        "plugin:window-state|filename",
        "plugin:log|log",
        "plugin:updater|check",
        "plugin:updater|download",
        "plugin:updater|download_and_install",
        "plugin:updater|install",
    ] {
        let reply = call(&window, command, json!({}));

        assert!(is_refused(&reply), "{command}: {reply:?}");
    }
}
