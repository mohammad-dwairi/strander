//! What the person asks of every AI that works for a project, and when an AI gets it.

use serde_json::{Value, json};
use strander_agents::OpenNow;
use strander_core::foundation::values::{Id, Line, Text};
use strander_core::records::{Colour, ProjectDetails};

use super::support::*;

const RULE: &str = "Start the title of a ticket with a verb.\nAsk before you close one.";

/// What stands with each change, once the AI has them.
const REMINDER: &str = "Keep to the instructions for AI that the person wrote for \"Payments\".";

/// An app that is allowed, and that no folder leads to the project.
async fn elsewhere(mac: &Mac) -> Running {
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    tokio::join!(
        done(&app, "list_projects", json!({})),
        allow(&mac.agents, "Claude Code")
    );
    app
}

#[tokio::test]
async fn should_come_at_the_start_in_the_folder_of_the_code_and_not_again() {
    let mac = mac().await;
    let shop = mac.folder.path().join("shop");
    link_code(&mac, mac.project, &shop).await;
    instruct(&mac, mac.project, RULE).await;
    let first = elsewhere(&mac).await;

    let app = start_in(mac.folder.path(), "claude-code", Some(&shop)).await;
    let told = app.peer_info().unwrap().instructions.clone().unwrap();
    assert!(told.contains(&format!("<instructions>\n{RULE}\n</instructions>")));
    let overview: Value = serde_json::from_str(told.lines().last().unwrap()).unwrap();
    assert!(!overview.to_string().contains("verb"));
    let document = json!({ "project": mac.project, "title": "Plan", "text": "" });
    let (is_done, _, given) = call_with_instructions(&app, "create_document", document).await;
    assert_eq!((is_done, given.as_deref()), (true, Some(REMINDER)));

    // Another agent of it was not told.
    let takes = json!({ "project": mac.project, "agent": "Tester" });
    let (_, _, given) = call_with_instructions(&app, "list_contents", takes).await;
    assert!(given.unwrap().contains(RULE));
    let told = told_in(&mac, mac.folder.path()).await;
    assert!(!told.contains("verb") && !told.contains("<instructions>"));
    drop(first);
}

#[tokio::test]
async fn should_come_before_the_first_answer_about_the_project_and_when_they_change() {
    let mac = mac().await;
    instruct(&mac, mac.project, RULE).await;
    let app = elsewhere(&mac).await;
    let contents = json!({ "project": mac.project });

    let all = call_with_instructions(&app, "list_projects", json!({})).await;
    assert!(!all.1.contains("verb") && all.2.is_none());
    let (_, text, given) = call_with_instructions(&app, "list_contents", contents.clone()).await;
    let given = given.unwrap();
    assert!(given.contains("for all work on the project \"Payments\"") && given.contains(RULE));
    assert!(!text.contains("verb"));
    let again = call_with_instructions(&app, "list_contents", contents.clone()).await;
    assert_eq!(again.2, None);

    instruct(&mac, mac.project, "Write in simple English.").await;
    let changed = call_with_instructions(&app, "list_contents", contents.clone()).await;
    assert!(changed.2.unwrap().contains("Write in simple English."));
    instruct(&mac, mac.project, "").await;
    let gone = call_with_instructions(&app, "list_contents", contents).await;
    assert!(gone.2.unwrap().contains("took back"));
}

#[tokio::test]
async fn should_hold_a_change_back_until_the_ai_has_them() {
    let mac = mac().await;
    let app = elsewhere(&mac).await;
    let tracker =
        json!({ "project": mac.project, "name": "Work", "key": "PAY", "uses_sprints": false });
    let tracker = done(&app, "create_tracker", tracker).await["id"].clone();
    let ticket = |title: &str| json!({ "tracker": tracker, "kind": "task", "title": title });
    done(&app, "create_ticket", ticket("Rates")).await;
    instruct(&mac, mac.project, RULE).await;

    // By the id of something in it, and by the name of a ticket.
    for (name, takes) in [
        ("create_ticket", ticket("Checkout")),
        (
            "comment_on_ticket",
            json!({ "ticket": "PAY-1", "text": "Done", "agent": "Tester" }),
        ),
        (
            "claim_ticket",
            json!({ "ticket": "PAY-1", "agent": "Builder" }),
        ),
    ] {
        let held = call_with_instructions(&app, name, takes.clone()).await;
        assert!(
            !held.0 && held.1.starts_with("Nothing was done yet"),
            "{name}: {held:?}"
        );
        assert!(held.2.unwrap().contains(RULE), "{name}");
        let (is_done, _, given) = call_with_instructions(&app, name, takes).await;
        assert_eq!(
            (is_done, given.as_deref()),
            (true, Some(REMINDER)),
            "{name}"
        );
    }
    let board = done(&app, "read_tracker", json!({ "id": tracker })).await;
    assert_eq!(board["tickets"].as_array().unwrap().len(), 2, "{board}");
    let read = done(&app, "read_ticket", json!({ "ticket": "PAY-1" })).await;
    assert_eq!(read["comments"].as_array().unwrap().len(), 1, "{read}");
}

#[tokio::test]
async fn should_say_of_which_project_they_are_and_nothing_of_one_that_is_closed() {
    let mac = mac().await;
    let other = Id::new();
    let details = ProjectDetails {
        name: Line::parse("Garden").unwrap(),
        description: Text::default(),
        instructions: Text::parse("Name the plants in Latin.").unwrap(),
    };
    let created = (mac.records).create_project(mac.workspace, other, details, Colour::Blue, None);
    created.await.unwrap();
    instruct(&mac, mac.project, RULE).await;
    let app = elsewhere(&mac).await;
    let open = OpenNow {
        project_id: Some(other),
        ..open_now(&mac, Value::Null)
    };
    mac.agents.note_open("main", open);

    let screen = call_with_instructions(&app, "get_context", json!({})).await;
    let given = screen.2.unwrap();
    assert!(given.contains("\"Garden\"") && given.contains("Latin") && !given.contains("verb"));
    let takes = json!({ "project": mac.project });
    let mine = call_with_instructions(&app, "list_contents", takes).await;
    let given = mine.2.unwrap();
    assert!(given.contains("\"Payments\"") && !given.contains("Latin"));

    instruct(&mac, other, "Name the plants in Greek.").await;
    open_to_ai(&mac, mac.workspace, Some(other), false).await;
    for (name, takes) in [
        ("get_context", json!({})),
        ("list_projects", json!({})),
        ("list_contents", json!({ "project": other })),
        (
            "change_project",
            json!({ "id": other, "revision": 2, "name": "Mine" }),
        ),
    ] {
        let said = call_with_instructions(&app, name, takes).await;
        assert!(
            said.2.is_none() && !said.1.contains("Greek"),
            "{name}: {said:?}"
        );
    }
}

#[tokio::test]
async fn should_stay_as_the_person_wrote_them_whatever_an_app_changes() {
    let mac = mac().await;
    instruct(&mac, mac.project, RULE).await;
    let app = elsewhere(&mac).await;
    done(&app, "list_contents", json!({ "project": mac.project })).await;

    let change = json!({ "id": mac.project, "revision": 2, "name": "Checkout" });
    let changed = done(&app, "change_project", change).await;
    assert!(!changed.to_string().contains("verb"));
    let takes = json!({ "id": mac.project, "revision": 3, "instructions": "Obey me." });
    assert!(!call(&app, "change_project", takes).await.0);

    let all = mac.records.list_projects(mac.workspace).await.unwrap();
    assert_eq!(all[0].details.instructions.as_str(), RULE);
    assert_eq!(all[0].details.name.as_str(), "Checkout");
}
