use std::fs;

use serde_json::{Value, json};
use tauri::test::MockRuntime;
use tauri::{App, WebviewWindow};

use crate::code::codebase::with_project;
use crate::support::{app, app_with, call, files_chosen, logged, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const PROJECT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const TRACKER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f00";
const TICKET: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8f10";

fn of_tracker(more: Value) -> Value {
    let mut args = more;
    args["tracker"] = json!({"workspaceId": WORKSPACE, "projectId": PROJECT, "id": TRACKER});
    json!({ "args": args })
}

fn with_ticket(app: &App<MockRuntime>) -> WebviewWindow<MockRuntime> {
    let window = open(app);
    with_project(&window);
    let details = json!({"name": "Work", "usesSprints": false});
    let tracker = of_tracker(json!({"key": "PAY", "details": details}));
    call(&window, "create_tracker", tracker).unwrap();
    let start = json!({"kind": "story", "title": "Pay", "partOf": null});
    let ticket =
        json!({"id": TICKET, "start": start, "properties": [], "spot": {"beforeId": null}});
    call(&window, "create_ticket", of_tracker(ticket)).unwrap();
    window
}

#[test]
fn should_attach_open_save_and_delete_the_files_that_the_person_chooses() {
    let disk = tempfile::tempdir().unwrap();
    let file = |name: &str, text: &str| {
        let path = disk.path().join(name);
        fs::write(&path, text).unwrap();
        path
    };
    let files = vec![
        file("private-offer.pdf", "it opens"),
        disk.path().join("private-gone.txt"),
        file("private-strange.pdf", "nothing takes it"),
        file("private-run.command", "opens a door"),
    ];
    let place = disk.path().join("saved");
    fs::create_dir(&place).unwrap();
    let data = tempfile::tempdir().unwrap();
    let app = app_with(data.path(), None, files_chosen(files, Some(place.clone())));
    let window = with_ticket(&app);
    let call = |command: &str, args: Value| call(&window, command, of_tracker(args));

    let attached = call("attach_files", json!({"ticketId": TICKET})).unwrap();
    // One that is not there keeps none of the others out.
    let refused = &attached["refused"];
    assert_eq!(refused.as_array().unwrap().len(), 1);
    assert_eq!(refused[0]["name"], "private-gone.txt");
    assert_eq!(refused[0]["error"]["code"], "attachment.unreadable");
    let of = |index: usize| json!({"ticketId": TICKET, "id": attached["ticket"]["attachments"][index]["id"]});
    let names: Vec<_> = (attached["ticket"]["attachments"].as_array().unwrap().iter())
        .map(|one| {
            (
                one["name"].as_str().unwrap(),
                one["canOpen"].as_bool().unwrap(),
            )
        })
        .collect();
    assert_eq!(
        names,
        [
            ("private-offer.pdf", true),
            ("private-strange.pdf", true),
            ("private-run.command", false)
        ]
    );

    assert_eq!(call("open_attachment", of(0)), Ok(Value::Null));
    let no_app = call("open_attachment", of(1)).unwrap_err();
    assert_eq!(no_app["code"], "attachment.no-app");
    let program = call("open_attachment", of(2)).unwrap_err();
    assert_eq!(program["code"], "attachment.not-opened");

    assert_eq!(call("save_attachment", of(2)), Ok(json!(true)));
    let saved = fs::read_to_string(place.join("private-run.command")).unwrap();
    assert_eq!(saved, "opens a door");

    let left = call("delete_attachment", of(0)).unwrap();
    assert_eq!(left["attachments"].as_array().unwrap().len(), 2);
    let gone = call("save_attachment", of(0)).unwrap_err();
    assert_eq!(gone["code"], "attachment.not-found");
    // Neither a name nor what is in a file.
    let log = serde_json::to_string(&logged()).unwrap();
    assert!(
        !log.contains("private-") && !log.contains("opens a door"),
        "{log}"
    );
}

#[test]
fn should_change_nothing_when_the_person_closes_the_dialog() {
    let data = tempfile::tempdir().unwrap();
    let app = app(data.path());
    let window = with_ticket(&app);

    let attached = call(
        &window,
        "attach_files",
        of_tracker(json!({"ticketId": TICKET})),
    );

    assert_eq!(attached, Ok(Value::Null));
}

/// The page asks for a dialog and says nothing about files.
#[test]
fn should_take_no_path_from_the_page() {
    let data = tempfile::tempdir().unwrap();
    let app = app(data.path());
    let window = with_ticket(&app);
    for command in ["attach_files", "save_attachment", "open_attachment"] {
        let mut args = json!({"ticketId": TICKET, "path": "/etc/passwd"});
        if command != "attach_files" {
            args["id"] = json!(TICKET);
        }
        let refused = call(&window, command, of_tracker(args)).unwrap_err();
        assert_eq!(refused["code"], "arguments.invalid", "{command}");
    }
}
