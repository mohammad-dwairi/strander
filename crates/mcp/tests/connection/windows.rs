//! What an app is told of the windows that the person has open.

use serde_json::{Value, json};
use strander_agents::OpenNow;

use super::support::*;

#[tokio::test]
async fn should_tell_of_the_window_used_last_and_name_only_the_others_it_may_know_of() {
    let mac = mac().await;
    let showing = |record: &Value| OpenNow {
        record_id: serde_json::from_value(record.clone()).unwrap(),
        ..open_now(&mac, Value::Null)
    };
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let document = |title: &str| json!({ "project": mac.project, "title": title, "text": "Long" });
    let (plan, ()) = tokio::join!(
        done(&app, "create_document", document("Plan")),
        allow(&mac.agents, "Claude Code")
    );
    let receipts = done(&app, "create_document", document("Receipts")).await;
    let home = OpenNow {
        workspace_id: personal(&mac).await,
        project_id: None,
        ..open_now(&mac, Value::Null)
    };
    let context = async || done(&app, "get_context", json!({})).await;

    mac.agents.note_front("window-2");
    mac.agents.note_open("window-2", showing(&receipts["id"]));
    mac.agents.note_front("main");
    mac.agents.note_open("main", showing(&plan["id"]));
    mac.agents.note_open("window-3", home);
    // It changes behind the one that the person is in.
    mac.agents.note_open("window-2", showing(&receipts["id"]));
    let told = context().await;
    assert_eq!(told["on_screen"]["title"], "Plan");
    assert!(told["note"].as_str().unwrap().contains("unrelated"));
    let others = told["other_windows"].as_array().unwrap();
    assert_eq!(others.len(), 1, "nothing is said of Personal: {told}");
    assert_eq!(others[0]["on_screen"]["title"], "Receipts");
    assert!(!told.to_string().contains("Long"));

    mac.agents.note_front("window-2");
    assert_eq!(context().await["on_screen"]["title"], "Receipts");
    mac.agents.forget_window("window-2");
    let told = context().await;
    assert_eq!(told["on_screen"]["title"], "Plan");
    assert_eq!(told.get("other_windows"), None);

    // No other window stands for one that the app may not know of, nor for one that is closed.
    mac.agents.note_front("window-3");
    let told = context().await;
    assert_eq!(
        (&told["open"], told.get("other_windows")),
        (&Value::Null, None)
    );
    mac.agents.forget_window("window-3");
    mac.agents.note_hidden("main");
    assert_eq!(context().await["open"], Value::Null);
}
