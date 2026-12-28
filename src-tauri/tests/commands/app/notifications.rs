use std::thread::sleep;
use std::time::Duration;

use serde_json::{Value, json};
use strander_lib::notifications::pressed;
use tauri::WebviewWindow;
use tauri::test::MockRuntime;

use crate::support::{app, call, open, personal};

const REMINDER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0";

fn state(window: &WebviewWindow<MockRuntime>) -> Value {
    call(window, "read_notifications", json!({ "args": {} })).unwrap()
}

/// Waits for what happens beside the command.
fn until(is_so: impl Fn() -> bool) {
    for _ in 0..1000 {
        if is_so() {
            return;
        }
        sleep(Duration::from_millis(5));
    }
    panic!("it did not happen");
}

fn create(window: &WebviewWindow<MockRuntime>) {
    let details = json!({"text": "Ask Lena", "day": "2027-01-11", "time": "09:30"});
    let args = json!({"workspaceId": personal(window), "id": REMINDER, "details": details});
    call(window, "create_reminder", json!({ "args": args })).unwrap();
}

fn reminder(window: &WebviewWindow<MockRuntime>) -> Value {
    let args = json!({"workspaceId": personal(window)});
    call(window, "list_reminders", json!({ "args": args })).unwrap()[0].clone()
}

fn shows(window: &WebviewWindow<MockRuntime>) -> Value {
    let args = json!({ "args": { "version": 0 } });
    call(window, "watch_window", args).unwrap()["shows"].clone()
}

#[test]
fn should_ask_the_system_with_the_first_reminder_and_not_before() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let choices = json!({"reminders": true, "agents": true});
    assert_eq!(
        state(&window),
        json!({"choices": choices, "standing": "undecided"})
    );

    create(&window);

    until(|| state(&window)["standing"] == "allowed");
}

#[test]
fn should_ask_nothing_for_a_reminder_that_the_person_wants_no_notification_of() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let off = json!({"reminders": false, "agents": false});
    let chosen = call(&window, "choose_notifications", json!({ "args": off })).unwrap();
    assert_eq!(chosen["choices"], off);

    create(&window);
    sleep(Duration::from_millis(50));

    assert_eq!(state(&window)["standing"], "undecided");
}

#[test]
fn should_finish_a_reminder_and_put_it_off_from_its_notification() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    create(&window);
    let id = format!("reminder:{REMINDER}");

    pressed(app.handle(), &id, Some("later"));
    until(|| reminder(&window)["revision"] == 2);
    let later = reminder(&window);
    assert_ne!(later["details"]["time"], "09:30");
    assert_eq!(later["doneAt"], Value::Null);

    pressed(app.handle(), &id, Some("done"));
    until(|| reminder(&window)["doneAt"].is_string());
    // It is over, so another press on the same one changes nothing.
    pressed(app.handle(), &id, Some("later"));
    sleep(Duration::from_millis(50));
    assert_eq!(reminder(&window)["revision"], 3);
    assert_eq!(shows(&window), Value::Null, "a button opens nothing");
}

#[test]
fn should_show_in_one_window_what_a_notification_was_about() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let one = format!("reminder:{REMINDER}");
    let expected = [
        (one.as_str(), json!({"is": "reminders", "id": REMINDER})),
        ("reminders", json!({"is": "reminders", "id": null})),
        ("apps", json!({"is": "agents"})),
    ];
    for (id, shown) in expected {
        pressed(app.handle(), id, None);

        assert_eq!(shows(&window), shown, "{id}");
        assert_eq!(shows(&window), Value::Null, "it is told once");
    }
}
