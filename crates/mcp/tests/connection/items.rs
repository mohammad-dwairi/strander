//! What an app writes: documents, pages and canvases.

use serde_json::{Value, json};
use strander_core::foundation::values::Id;

use super::support::*;

#[tokio::test]
async fn should_write_under_the_name_of_the_app_and_only_on_what_it_read() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "codex-mcp-client").await;
    let takes = json!({ "project": mac.project, "title": "Faster checkout", "goal": "Under 400 ms",
        "steps": ["Measure it", "Cache the rates"] });
    let (plan, ()) = tokio::join!(
        done(&app, "create_plan", takes),
        allow(&mac.agents, "Codex")
    );

    let changed = done(
        &app,
        "change_plan",
        json!({ "id": plan["id"], "revision": 1, "goal": "Under 300 ms" }),
    );
    assert_eq!(changed.await["revision"], 2);
    let late = json!({ "id": plan["id"], "revision": 1, "approach": "Cache" });
    let (is_done, text) = call(&app, "change_plan", late).await;
    assert!(!is_done && text.contains("Read it again"), "{text}");

    let read = done(&app, "read_item", json!({ "id": plan["id"] })).await;
    assert_eq!(
        (&read["goal"], &read["approach"]),
        (&json!("Under 300 ms"), &json!(""))
    );
    assert_eq!(read["steps"], json!(["Measure it", "Cache the rates"]));

    let activity = mac
        .records
        .list_activity(mac.workspace, Some(mac.project), 10)
        .await
        .unwrap();
    assert_eq!(activity.len(), 2);
    for done in activity {
        assert_eq!(done.app.unwrap().as_str(), "Codex");
    }
    let state = mac.agents.look().await;
    assert_eq!(state.changes, 2);
    assert!(state.agents[0].about.is_some());
}

#[tokio::test]
async fn should_tell_a_workspace_from_its_project_with_the_same_id() {
    // Strander gave the first workspace of an older person the id of their first project.
    let id = Id::new();
    let mac = mac_with(id, id).await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let in_project = json!({ "project": id, "title": "Story", "text": "A lighthouse." });
    tokio::join!(
        done(&app, "create_document", in_project),
        allow(&mac.agents, "Claude Code")
    );
    let handbook = json!({ "workspace": id, "title": "Handbook", "text": "Ours." });
    let handbook = done(&app, "create_document", handbook).await;

    let titles = |contents: &Value| -> Vec<String> {
        let items = contents["items"].as_array().unwrap().iter();
        items
            .map(|item| item["title"].as_str().unwrap().to_owned())
            .collect()
    };
    let project = done(&app, "list_contents", json!({ "project": id })).await;
    assert_eq!(titles(&project), ["Story"]);
    let itself = done(&app, "list_contents", json!({ "workspace": id })).await;
    assert_eq!(titles(&itself), ["Handbook"]);

    for unclear in [json!({}), json!({ "project": id, "workspace": id })] {
        let (is_done, text) = call(&app, "list_contents", unclear).await;
        assert!(!is_done && text.contains("either"), "{text}");
    }
    let wrong = json!({ "project": handbook["id"] });
    let (is_done, text) = call(&app, "list_contents", wrong).await;
    assert!(!is_done && text.contains("no project"), "{text}");
}

#[tokio::test]
async fn should_replace_words_of_a_document_only_when_they_are_there_once() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let takes =
        json!({ "workspace": mac.workspace, "title": "Notes", "text": "One two.\n\nTwo two." });
    let (document, ()) = tokio::join!(
        done(&app, "create_document", takes),
        allow(&mac.agents, "Claude Code")
    );
    let change = |find: &str| json!({ "id": document["id"], "revision": 1, "replace": [{ "find": find, "with": "three" }] });

    assert!(!call(&app, "change_document", change("two")).await.0);
    assert!(!call(&app, "change_document", change("four")).await.0);
    done(&app, "change_document", change("Two two")).await;
    let takes = json!({ "workspace": mac.workspace });
    let last = done(&app, "list_changes", takes).await["changes"][0]["change"].clone();
    let change = done(&app, "read_change", json!({ "change": last })).await;
    assert_eq!(
        change["states"]["before"]["content"]["text"],
        "One two.\n\nTwo two."
    );

    let read = done(&app, "read_item", json!({ "id": document["id"] })).await;
    assert_eq!(read["text"], "One two.\n\nthree.");
}

#[tokio::test]
async fn should_make_a_page_and_change_a_part_of_it() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let page = |html: &str| json!({ "project": mac.project, "title": "Load times", "html": html });
    let (made, ()) = tokio::join!(
        done(
            &app,
            "create_page",
            page("<h1>Under 400 ms</h1><p>In May.</p>")
        ),
        allow(&mac.agents, "Claude Code")
    );

    let change = |html: Value| {
        let mut takes = json!({ "id": made["id"], "revision": 1 });
        takes
            .as_object_mut()
            .unwrap()
            .extend(html.as_object().unwrap().clone());
        takes
    };
    let part = json!({ "replace": [{ "find": "In May.", "with": "In June." }] });
    done(&app, "change_page", change(part)).await;
    let read = done(&app, "read_item", json!({ "id": made["id"] })).await;
    assert_eq!(read["html"], "<h1>Under 400 ms</h1><p>In June.</p>");
    let found = done(&app, "search", json!({ "words": "june 400" })).await;
    assert_eq!(found["found"][0]["id"], made["id"]);

    // What would not work is refused with the reason, so that the app does not take it for done.
    for html in [
        "<script>go()</script>",
        "<p><IFRAME src=x>",
        "<link href=x>",
    ] {
        let (is_done, text) = call(&app, "create_page", page(html)).await;
        assert!(!is_done && text.contains("A page"), "{text}");
    }
    // With code goes what is seen before it runs.
    done(
        &app,
        "create_page",
        page("<p id=a>1</p><script>a.append(2)</script>"),
    )
    .await;
}

#[tokio::test]
async fn should_draw_on_a_canvas_and_change_what_is_there() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let (_, created) = tokio::join!(
        allow(&mac.agents, "Claude Code"),
        done(
            &app,
            "create_canvas",
            json!({ "project": mac.project, "title": "Checkout",
                "diagram": "flowchart TD\n  A[Basket] --> B{Paid?}" })
        )
    );
    let id = &created["id"];
    let read = done(&app, "read_item", json!({ "id": id })).await;
    let part = |read: &Value, text: &str| {
        let parts = read["parts"].as_array().unwrap();
        parts
            .iter()
            .find(|part| part["text"] == text)
            .unwrap()
            .clone()
    };
    assert_eq!(part(&read, "Paid?")["kind"], "decision");
    assert_eq!(read["lines"][0]["to"], part(&read, "Paid?")["id"]);

    let changed = done(
        &app,
        "change_canvas",
        json!({ "id": id, "revision": read["revision"],
            "add_parts": [
                { "key": "after", "kind": "group", "text": "After" },
                { "key": "send", "kind": "process", "text": "Send it", "group": "after", "color": "green" },
            ],
            "add_lines": [{ "from": part(&read, "Paid?")["id"], "to": "send", "label": "yes" }],
            "change_parts": [{ "id": part(&read, "Basket")["id"], "text": "Full basket" }] }),
    )
    .await;
    assert_eq!(changed["new_parts"].as_array().unwrap().len(), 2);
    let read = done(&app, "read_item", json!({ "id": id })).await;
    let sent = part(&read, "Send it");
    assert_eq!(sent["group"], part(&read, "After")["id"]);
    assert_eq!(sent["color"], "green");
    assert_eq!(read["lines"][1]["label"], "yes");
    part(&read, "Full basket");

    let old = json!({ "id": id, "revision": created["revision"], "diagram": "erDiagram\n  A ||--|| B : is" });
    let (is_done, text) = call(&app, "draw_diagram", old).await;
    assert!(!is_done && text.contains("Read it again"), "{text}");
    let wrong = json!({ "id": id, "revision": read["revision"], "diagram": "flowchart TD\n  A[" });
    let (is_done, text) = call(&app, "draw_diagram", wrong).await;
    assert!(!is_done && text.contains("Line 2"), "{text}");
    let other = json!({ "id": id, "revision": read["revision"],
        "add_parts": [{ "key": "a", "kind": "item", "item": id }] });
    let (is_done, text) = call(&app, "change_canvas", other).await;
    assert!(!is_done && text.contains("none of them"), "{text}");
}
