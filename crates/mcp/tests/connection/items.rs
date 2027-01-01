//! What an app writes: documents, pages and canvases.

use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::DocumentAt;

use super::support::*;

#[tokio::test]
async fn should_write_under_the_name_of_the_app_and_only_on_what_it_read() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "codex-mcp-client").await;
    let takes = json!({ "project": mac.project, "title": "Faster checkout",
        "text": "Under 400 ms\n\n- [ ] Measure it" });
    let (written, ()) = tokio::join!(
        done(&app, "create_document", takes),
        allow(&mac.agents, "Codex")
    );

    let changed = done(
        &app,
        "change_document",
        json!({ "id": written["id"], "revision": 1,
            "replace": [{ "find": "400 ms", "with": "300 ms" }] }),
    );
    assert_eq!(changed.await["revision"], 2);
    let late = json!({ "id": written["id"], "revision": 1, "text": "Cache" });
    let (is_done, text) = call(&app, "change_document", late).await;
    assert!(!is_done && text.contains("Read it again"), "{text}");

    let read = read_item(&app, &written["id"]).await;
    assert_eq!(
        read["text"],
        "Under 300 ms

- [ ] Measure it"
    );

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
async fn should_tell_a_workspace_itself_from_its_project() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let in_project = json!({ "project": mac.project, "title": "Story", "text": "A lighthouse." });
    tokio::join!(
        done(&app, "create_document", in_project),
        allow(&mac.agents, "Claude Code")
    );
    let handbook = json!({ "workspace": mac.workspace, "title": "Handbook", "text": "Ours." });
    let handbook = done(&app, "create_document", handbook).await;

    let titles = |contents: &Value| -> Vec<String> {
        let items = contents["items"].as_array().unwrap().iter();
        items
            .map(|item| item["title"].as_str().unwrap().to_owned())
            .collect()
    };
    let project = done(&app, "list_contents", json!({ "project": mac.project })).await;
    assert_eq!(titles(&project), ["Story"]);
    let itself = done(&app, "list_contents", json!({ "workspace": mac.workspace })).await;
    assert_eq!(titles(&itself), ["Handbook"]);

    for unclear in [
        json!({}),
        json!({ "project": mac.project, "workspace": mac.workspace }),
    ] {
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

    let read = read_item(&app, &document["id"]).await;
    assert_eq!(read["text"], "One two.\n\nthree.");
}

#[tokio::test]
async fn should_make_a_version_of_what_it_changes_and_say_what_that_was() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let takes = json!({ "workspace": mac.workspace, "title": "Notes", "text": "One." });
    let (document, ()) = tokio::join!(
        done(&app, "create_document", takes),
        allow(&mac.agents, "Claude Code")
    );
    let id = &document["id"];
    let changed = json!({ "id": id, "revision": 1, "text": "Two.", "note": "Said otherwise" });
    let version = &done(&app, "change_document", changed).await["version"];
    assert_eq!(
        *version,
        json!({ "number": 1, "by": "Claude Code", "note": "Said otherwise", "is_typed_since": false })
    );
    assert_eq!(read_item(&app, id).await["version"], *version);

    open_to_ai(&mac, personal(&mac).await, None, true).await;
    let scratch = json!({ "text": "Ask Lina", "title": "Ask" });
    let scratch = done(&app, "create_scratch", scratch).await;
    let noted = json!({ "id": scratch["id"], "revision": 1, "text": "Ask", "note": "Shorter" });
    let (is_done, text) = call(&app, "change_document", noted).await;
    assert!(!is_done && text.contains("versions"), "{text}");
}

#[tokio::test]
async fn should_answer_the_comments_of_the_person_and_say_which_one_a_change_is_for() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let takes = json!({ "project": mac.project, "title": "Speed", "text": "It takes four seconds. So be it." });
    let (document, ()) = tokio::join!(
        done(&app, "create_document", takes),
        allow(&mac.agents, "Claude Code")
    );
    let id = &document["id"];
    let at = DocumentAt {
        workspace: mac.workspace,
        project: Some(mac.project),
        id: serde_json::from_value(id.clone()).unwrap(),
    };
    let comment = Id::new();
    let words = json!({ "said": "four seconds", "before": "It takes", "after": ". So be it." });
    let words = serde_json::from_value(words).unwrap();
    let text = serde_json::from_value(json!("Measured?")).unwrap();
    (mac.records
        .comment_on_document(at, comment, Some(words), text)
        .await)
        .unwrap();

    assert_eq!(read_item(&app, id).await["open_comments"], 1);
    let read = done(&app, "read_comments", json!({ "id": id })).await;
    assert_eq!(read["open"][0]["about"]["words"], "four seconds");
    let answer = json!({ "id": id, "comment": comment, "text": "In May. Shall I do it again?" });
    done(&app, "answer_comment", answer).await;
    let change = |comment: Id, find: &str| json!({ "id": id, "revision": 1, "replace": [{ "find": find, "with": "two", "comment": comment }] });
    let (is_done, text) = call(&app, "change_document", change(Id::new(), "four")).await;
    assert!(!is_done && text.contains("no such comment"), "{text}");
    done(&app, "change_document", change(comment, "four")).await;

    let answers = &mac.records.list_document_comments(at).await.unwrap()[0].answers;
    assert_eq!(answers.len(), 2);
    let change = answers[1].change.as_ref().unwrap();
    assert_eq!((change.version, change.is.as_str()), (2, "two"));

    (mac.records.close_document_comment(at, comment, true).await).unwrap();
    let late = json!({ "id": id, "comment": comment, "text": "Done" });
    let (is_done, text) = call(&app, "answer_comment", late).await;
    assert!(!is_done && text.contains("closed"), "{text}");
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
    let read = read_item(&app, &made["id"]).await;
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
async fn should_make_a_tour_and_bring_one_step_up_to_date() {
    const THEN: &str = "4f1c2ab09d3e5f60718293a4b5c6d7e8f9012345";
    const NOW: &str = "0123456789abcdef0123456789abcdef01234567";
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let step = |title: &str, file: &str| json!({ "title": title, "text": "It is kept.", "file": file, "first_line": 6, "last_line": 9 });
    let tour = |steps: Value| {
        json!({ "project": mac.project, "title": "How checkout works", "text": "One press on Pay.",
            "commit": THEN, "steps": steps })
    };
    let steps = json!([
        step("One button", "shop/src/basket.ts"),
        step("The price", "shop/src/price.ts"),
        { "title": "Pressed twice", "text": "A diagram." }
    ]);
    let (made, ()) = tokio::join!(
        done(&app, "create_tour", tour(steps)),
        allow(&mac.agents, "Claude Code")
    );

    let id = &made["id"];
    let change = json!({ "id": id, "revision": 1, "commit": NOW,
        "change_steps": [{ "step": 2, "text": "It is kept for a day.", "first_line": 12 }] });
    done(&app, "change_tour", change).await;

    let read = read_item(&app, id).await;
    assert_eq!(read["kind"], "tour");
    let [first, second, third] = read["steps"].as_array().unwrap().as_slice() else {
        panic!("{read}")
    };
    assert_eq!(
        *first,
        json!({ "step": 1, "title": "One button", "text": "It is kept.", "file": "shop/src/basket.ts",
            "first_line": 6, "last_line": 9, "commit": THEN })
    );
    assert_eq!(
        *second,
        json!({ "step": 2, "title": "The price", "text": "It is kept for a day.", "file": "shop/src/price.ts",
            "first_line": 12, "last_line": 12, "commit": NOW })
    );
    assert_eq!(
        *third,
        json!({ "step": 3, "title": "Pressed twice", "text": "A diagram." })
    );
    // An app learns which step is wrong, and that new lines need a commit and an old step does not get one unseen.
    for (action, takes, why) in [
        (
            "create_tour",
            tour(json!([step("One", "shop/a.ts"), step("Two", "a.ts")])),
            "Step 2",
        ),
        ("create_tour", tour(json!([])), "without a step"),
        (
            "change_tour",
            json!({ "id": id, "revision": 1, "title": "Late" }),
            "changed",
        ),
        (
            "change_tour",
            json!({ "id": id, "revision": 2, "change_steps": [{ "step": 4, "text": "" }] }),
            "no step 4",
        ),
        (
            "change_tour",
            json!({ "id": id, "revision": 2, "commit": NOW, "change_steps": [{ "step": 3, "first_line": 2 }] }),
            "`file`",
        ),
        (
            "change_tour",
            json!({ "id": id, "revision": 2, "commit": NOW, "change_steps": [{ "step": 1, "text": "New" }] }),
            "first_line",
        ),
    ] {
        let (is_done, text) = call(&app, action, takes).await;
        assert!(!is_done && text.contains(why), "{text}");
    }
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
    let read = read_item(&app, id).await;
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
    let read = read_item(&app, id).await;
    let sent = part(&read, "Send it");
    assert_eq!(sent["group"], part(&read, "After")["id"]);
    assert_eq!(sent["color"], "green");
    assert_eq!(read["lines"][1]["label"], "yes");
    part(&read, "Full basket");

    let old = json!({ "id": id, "revision": created["revision"], "diagram": "erDiagram\n  A ||--|| B : is" });
    let (is_done, text) = call(&app, "change_canvas", old).await;
    assert!(!is_done && text.contains("Read it again"), "{text}");
    let more =
        json!({ "id": id, "revision": read["revision"], "diagram": "flowchart TD\n  C[Refund]" });
    done(&app, "change_canvas", more).await;
    let read = read_item(&app, id).await;
    part(&read, "Refund");
    part(&read, "Full basket");
    let wrong = json!({ "id": id, "revision": read["revision"], "diagram": "flowchart TD\n  A[" });
    let (is_done, text) = call(&app, "change_canvas", wrong).await;
    assert!(!is_done && text.contains("Line 2"), "{text}");
    let other = json!({ "id": id, "revision": read["revision"],
        "add_parts": [{ "key": "a", "kind": "item", "item": id }] });
    let (is_done, text) = call(&app, "change_canvas", other).await;
    assert!(!is_done && text.contains("none of them"), "{text}");
}
