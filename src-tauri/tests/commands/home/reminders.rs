use serde_json::{Value, json};

use crate::support::{app, call, open, personal};

const REMINDER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0";

/// The arguments of a command on something in Personal.
fn at(personal: &Value, more: Value) -> Value {
    let mut args = json!({ "workspaceId": personal });
    let fields = args.as_object_mut().unwrap();
    fields.extend(more.as_object().unwrap().clone());
    json!({ "args": args })
}

#[test]
fn should_create_finish_list_and_delete_a_reminder() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let personal = personal(&window);
    let call = |command: &str, args: Value| call(&window, command, at(&personal, args));
    let details = json!({"text": "Ask Lena", "day": "2027-01-11", "time": "09:30"});

    let created = call(
        "create_reminder",
        json!({"id": REMINDER, "details": details}),
    )
    .unwrap();
    assert_eq!(created["details"], details);
    assert_eq!(created["doneAt"], Value::Null);
    let change = json!({"id": REMINDER, "revision": 1, "details": details, "isDone": true});
    let changed = call("change_reminder", change).unwrap();
    assert_eq!(changed["revision"], 2);
    assert!(changed["doneAt"].is_string());
    assert_eq!(call("list_reminders", json!({})), Ok(json!([changed])));

    call("delete_reminder", json!({"id": REMINDER, "revision": 2})).unwrap();

    assert_eq!(call("list_reminders", json!({})), Ok(json!([])));
}

#[test]
fn should_refuse_a_day_that_is_not_there_and_a_text_of_two_lines() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);
    let personal = personal(&window);
    for details in [
        json!({"text": "Ask Lena", "day": "2027-02-30", "time": null}),
        json!({"text": "Ask Lena", "day": "tomorrow", "time": null}),
        json!({"text": "Ask Lena\nand Omar", "day": "2027-01-11", "time": null}),
        json!({"text": " ", "day": "2027-01-11", "time": null}),
        json!({"text": "Ask Lena", "day": "2027-01-11", "time": "24:00"}),
    ] {
        let args = at(&personal, json!({"id": REMINDER, "details": details}));

        let refusal = call(&window, "create_reminder", args).unwrap_err();

        assert_eq!(refusal["kind"], "input", "{details}");
    }
}
