//! The questions of a project: an app asks and suggests, and the person decides.

use serde_json::{Value, json};
use strander_agents::actions;
use strander_core::records::GivenAnswer;

use super::support::*;

#[tokio::test]
async fn should_ask_and_suggest_and_go_by_what_the_person_decided() {
    let mac = mac().await;
    let shop = mac.folder.path().join("shop");
    link_code(&mac, mac.project, &shop).await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    tokio::join!(
        done(&app, "list_projects", json!({})),
        allow(&mac.agents, "Claude Code")
    );
    let tracker =
        json!({ "project": mac.project, "name": "Work", "key": "PAY", "uses_sprints": false });
    let tracker = done(&app, "create_tracker", tracker).await["id"].clone();
    let ticket = json!({ "tracker": tracker, "kind": "task", "title": "Cache the prices" });
    done(&app, "create_ticket", ticket).await;

    let question = json!({ "project": mac.project, "question": "How long may a price stay?", "labels": ["prices"],
        "answers": [{ "answer": "One hour", "means": "A sale shows late." }, { "answer": "A day" }],
        "suggestion": { "answer": "One hour", "why": "Sales begin on the hour." }, "waiting": ["PAY-1"] });
    let asked = done(&app, "add_question", question).await;
    assert_eq!(asked["waiting"][0]["ticket"], "PAY-1");
    assert_eq!(asked["suggested"]["by"], "Claude Code");
    let waits = done(&app, "read_ticket", json!({ "ticket": "PAY-1" })).await;
    assert_eq!(waits["waits_for"][0]["is_open"], true);
    let start: Value = overview(&mac, &shop).await;
    assert_eq!(
        start["open_questions"],
        json!(["How long may a price stay?"])
    );
    assert_eq!(start["decided"], Value::Null);
    let changed = json!({ "project": mac.project, "id": asked["id"], "revision": 1, "context": "See the cache." });
    assert_eq!(done(&app, "change_question", changed).await["revision"], 2);
    let other = json!({ "project": mac.project, "id": asked["id"], "revision": 2,
        "suggestion": { "answer": "A day", "why": "Fewer calls." } });
    let suggested = done(&app, "change_question", other.clone()).await;
    assert_eq!(suggested["suggested"]["answer"], "A day");
    assert_eq!(suggested["revision"], 3);
    let (is_done, text) = call(&app, "change_question", other.clone()).await;
    assert!(!is_done && text.contains("Read it again"), "{text}");

    let mut both = other.clone();
    both["revision"] = 3.into();
    both["context"] = json!("See the sales.");
    both["suggestion"]["answer"] = json!("One hour");
    let both = done(&app, "change_question", both).await;
    assert_eq!(
        (&both["context"], &both["suggested"]["answer"]),
        (&json!("See the sales."), &json!("One hour"))
    );

    let id = serde_json::from_value(asked["id"].clone()).unwrap();
    let answer = json!({ "answer": "One hour", "why": "So that a sale shows." });
    let answer: GivenAnswer = serde_json::from_value(answer).unwrap();
    let decided = (mac.records).decide_question(mac.workspace, mac.project, id, 5, answer);
    decided.await.unwrap();

    let mut late = other;
    late["revision"] = 6.into();
    // The labels could be changed, but nothing is when a part is refused.
    late["labels"] = json!(["late"]);
    let (is_done, text) = call(&app, "change_question", late).await;
    assert!(!is_done && text.contains("Only the person"), "{text}");
    let list = async |more: Value| {
        let mut takes = json!({ "project": mac.project });
        takes
            .as_object_mut()
            .unwrap()
            .extend(more.as_object().unwrap().clone());
        done(&app, "list_questions", takes).await
    };
    let decided = list(json!({ "state": "decided", "labels": ["prices"] })).await;
    assert_eq!(
        decided["questions"][0]["decided"]["why"],
        "So that a sale shows."
    );
    assert_eq!(decided["labels"], json!(["prices"]));
    assert_eq!(
        list(json!({ "state": "open" })).await["questions"],
        json!([])
    );
    assert_eq!(
        list(json!({ "labels": ["cache"] })).await["questions"],
        json!([])
    );
    let start = overview(&mac, &shop).await;
    assert_eq!(
        start["decided"],
        json!(["How long may a price stay? One hour"])
    );
    assert_eq!(start["open_questions"], Value::Null);
}

/// The one promise that all of this rests on: what stands there as decided, the person decided.
#[test]
fn should_give_an_app_nothing_that_decides() {
    for action in actions::all() {
        let words = action.name.split('_');
        for word in words {
            assert!(!["decide", "reopen"].contains(&word), "{}", action.name);
        }
        let says = Value::Object(action.takes).to_string();
        assert!(!action.name.contains("question") || !says.contains("\"decision\""));
    }
}

async fn overview(mac: &Mac, folder: &std::path::Path) -> Value {
    let told = told_in(mac, folder).await;
    serde_json::from_str(told.lines().last().unwrap()).unwrap()
}
