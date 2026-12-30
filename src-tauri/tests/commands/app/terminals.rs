use serde_json::{Value, json};
use tauri::WebviewWindow;
use tauri::ipc::{CallbackFn, InvokeBody, InvokeResponseBody};
use tauri::test::{INVOKE_KEY, MockRuntime, get_ipc_response};
use tauri::webview::InvokeRequest;

use crate::support::{app, call, logged, open};

const ID: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ef1";

/// The bytes that a terminal answers, which are no JSON.
fn read(window: &WebviewWindow<MockRuntime>) -> Vec<u8> {
    let request = InvokeRequest {
        cmd: "read_terminal".into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(json!({ "args": { "id": ID } })),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.into(),
    };
    match get_ipc_response(window, request).expect("the terminal is open") {
        InvokeResponseBody::Raw(bytes) => bytes,
        InvokeResponseBody::Json(text) => panic!("the reply is no bytes: {text}"),
    }
}

fn open_one(window: &WebviewWindow<MockRuntime>) {
    let args =
        json!({ "args": { "id": ID, "columns": 80, "rows": 24, "start": { "in": "home" } } });
    assert_eq!(call(window, "open_terminal", args), Ok(Value::Null));
}

#[test]
fn should_run_what_is_typed_answer_it_as_bytes_and_keep_all_of_it_from_the_log() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    open_one(&window);

    let typed = json!({ "args": { "id": ID, "text": "echo priv\"\"ate; exit\n" } });
    assert_eq!(call(&window, "write_terminal", typed), Ok(Value::Null));
    let mut shown = Vec::new();
    loop {
        let bytes = read(&window);
        if bytes.is_empty() {
            break;
        }
        shown.extend(bytes);
    }

    assert!(String::from_utf8_lossy(&shown).contains("private"));
    let lines = logged();
    let of_terminal = |line: &&Value| line.to_string().contains(ID);
    assert_eq!(lines.iter().filter(of_terminal).count(), 2, "{lines:?}");
    for word in ["private", "priv\\\"\\\"ate"] {
        assert!(!lines.iter().any(|line| line.to_string().contains(word)));
    }
}

#[test]
fn should_let_the_page_choose_neither_the_program_nor_its_folder_nor_a_variable() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    for (field, value) in [
        ("program", json!("/bin/sh")),
        ("command", json!("ls")),
        ("args", json!(["-c", "ls"])),
        ("folder", json!("/")),
        ("env", json!({ "PATH": "/tmp" })),
        ("start", json!("/")),
        ("start", json!({ "in": "home", "folder": "/" })),
        ("start", json!({ "in": "codebase", "codebase": "/" })),
        ("start", json!({ "in": "adding", "app": "ls" })),
        (
            "start",
            json!({ "in": "adding", "app": "claude", "command": "ls" }),
        ),
    ] {
        let mut args = json!({ "id": ID, "columns": 80, "rows": 24, "start": { "in": "home" } });
        args[field] = value;

        let reply = call(&window, "open_terminal", json!({ "args": args }));

        assert_eq!(reply.unwrap_err()["code"], "arguments.invalid", "{field}");
    }
}

#[test]
fn should_refuse_a_size_and_a_text_out_of_their_limits() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let size = |columns: u32| json!({ "args": { "id": ID, "columns": columns, "rows": 24 } });
    let new = |columns: u32| json!({ "args": { "id": ID, "columns": columns, "rows": 24, "start": { "in": "home" } } });
    let text = |length: usize| json!({ "args": { "id": ID, "text": "a".repeat(length) } });

    for (command, args, code) in [
        ("open_terminal", new(0), "arguments.invalid"),
        ("open_terminal", new(1_001), "arguments.invalid"),
        ("resize_terminal", size(70_000), "arguments.invalid"),
        ("write_terminal", text(65_537), "arguments.invalid"),
        ("write_terminal", text(65_536), "terminal.not-found"),
    ] {
        let reply = call(&window, command, args);

        assert_eq!(reply.unwrap_err()["code"], code, "{command}");
    }
}
