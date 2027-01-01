//! Personal, which the person opens to each app by itself.

use serde_json::{Value, json};
use strander_agents::OpenNow;
use strander_core::foundation::values::{Id, Line, Text};
use strander_core::records::{AppName, Colour, ProjectDetails, TicketSpot, TrackerAt, TrackerKey};

use super::support::*;

/// What stands in Personal, each with a word that nothing else has.
async fn fill_personal(mac: &Mac) -> (Id, Value) {
    let mine = personal(mac).await;
    let project = Id::new();
    let details = ProjectDetails {
        name: Line::parse("Secret house").unwrap(),
        description: Text::default(),
    };
    (mac.records
        .create_project(mine, project, details, Colour::Blue)
        .await)
        .unwrap();
    link_code_in(mac, mine, project, &mac.folder.path().join("house")).await;
    let make = async |project: Option<Id>, content: Value| {
        let title = format!("Secret {}", content["kind"].as_str().unwrap());
        let details = json!({ "title": title, "content": content });
        let details = serde_json::from_value(details).unwrap();
        let made = mac
            .records
            .create_item(mine, project, Id::new(), None, details);
        made.await.unwrap().id
    };
    let scratch = make(None, json!({ "kind": "scratch", "text": "secret" })).await;
    let document = json!({ "kind": "document", "text": "secret", "screens": "headings" });
    let document = make(Some(project), document).await;
    let canvas = json!({ "kind": "canvas", "nodes": [], "edges": [], "background": "dots" });
    let canvas = make(Some(project), canvas).await;
    let page = json!({ "kind": "page", "html": "<p>secret</p>" });
    let page = make(Some(project), page).await;
    let tour = json!({ "kind": "tour", "text": "secret", "steps": [] });
    let tour = make(Some(project), tour).await;
    let name = Line::parse("Secret folder").unwrap();
    let folder = (mac.records).create_folder(mine, Some(project), Id::new(), None, name);
    let folder = folder.await.unwrap().id;
    let note = json!({ "title": "Secret note", "text": "" });
    let note = serde_json::from_value(note).unwrap();
    let note = (mac.records).create_pinned_note(mine, Some(project), Id::new(), note);
    let note = note.await.unwrap().id;
    let question = json!({ "question": "Secret color?", "context": "", "labels": ["secret"], "answers": [], "waiting": [] });
    let question = serde_json::from_value(question).unwrap();
    let question = (mac.records).ask_question(mine, project, Id::new(), question, None);
    let question = question.await.unwrap().id;
    let reminder = json!({ "text": "Secret call", "day": "2027-01-11", "time": null });
    let reminder = serde_json::from_value(reminder).unwrap();
    let reminder = mac.records.create_reminder(mine, Id::new(), reminder).await;
    let at = TrackerAt {
        workspace_id: mine,
        project_id: project,
        id: Id::new(),
    };
    let about = json!({ "name": "Secret work", "usesSprints": true });
    let about = serde_json::from_value(about).unwrap();
    let key = TrackerKey::parse("HOUSE").unwrap();
    mac.records.create_tracker(at, key, about).await.unwrap();
    let ticket = json!({ "kind": "task", "title": "Secret roof", "partOf": null });
    let ticket = serde_json::from_value(ticket).unwrap();
    let last = TicketSpot { before_id: None };
    let ticket = mac
        .records
        .create_ticket(at, Id::new(), ticket, vec![], last);
    let ticket = ticket.await.unwrap().summary.id;
    let change = mac.records.list_activity(mine, None, 1).await.unwrap()[0].id;
    (
        mine,
        json!({ "workspace": mine, "project": project, "scratch": scratch, "document": document,
            "canvas": canvas, "page": page, "tour": tour, "folder": folder, "note": note, "question": question, "tracker": at.id, "ticket": ticket, "reminder": reminder.unwrap().id, "change": change }),
    )
}

/// An app remembers the ids of what it could see once, so none of them may open anything after the person took that back.
#[tokio::test]
async fn should_keep_personal_from_an_app_until_the_person_lets_it_in() {
    let mac = mac().await;
    let (mine, there) = fill_personal(&mac).await;
    let open = OpenNow {
        workspace_id: mine,
        project_id: serde_json::from_value(there["project"].clone()).unwrap(),
        record_id: serde_json::from_value(there["document"].clone()).unwrap(),
        ..open_now(&mac, Value::Null)
    };
    mac.agents.note_open("main", open);
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let (all, ()) = tokio::join!(
        done(&app, "list_projects", json!({})),
        allow(&mac.agents, "Claude Code")
    );
    assert_eq!(all["workspaces"].as_array().unwrap().len(), 1);
    assert!(all["note"].as_str().unwrap().contains("not let you"));
    let context = done(&app, "get_context", json!({})).await;
    assert_eq!(context["open"], Value::Null);

    let found = done(&app, "search", json!({ "words": "secret" })).await;
    assert_eq!(found["found"], json!([]));
    let read = done(
        &app,
        "read_items",
        json!({ "ids": [there["document"], there["scratch"]] }),
    )
    .await;
    assert!(
        !read.to_string().to_lowercase().contains("secret"),
        "{read}"
    );

    // Every action that names something is tried with each id that is there, and with the name of the ticket.
    let own = done(
        &app,
        "create_document",
        json!({ "project": mac.project, "title": "Own", "text": "" }),
    );
    let own = own.await["id"].clone();
    let before = everything_in(&mac, mine).await;
    let mut names: Vec<Value> = there.as_object().unwrap().values().cloned().collect();
    names.push(json!("HOUSE-1"));
    let tried = [
        ("list_contents", json!({}), "workspace"),
        ("list_contents", json!({}), "project"),
        ("list_changes", json!({}), "workspace"),
        ("list_changes", json!({}), "project"),
        ("read_item", json!({}), "id"),
        ("read_tracker", json!({}), "id"),
        ("read_ticket", json!({}), "ticket"),
        ("read_change", json!({}), "change"),
        ("undo_change", json!({}), "change"),
        ("create_project", json!({ "name": "New" }), "workspace"),
        (
            "change_project",
            json!({ "revision": 1, "name": "New" }),
            "id",
        ),
        (
            "create_document",
            json!({ "title": "New", "text": "" }),
            "project",
        ),
        (
            "create_document",
            json!({ "title": "New", "text": "" }),
            "workspace",
        ),
        ("create_canvas", json!({ "title": "New" }), "workspace"),
        (
            "create_page",
            json!({ "title": "New", "html": "<p>1</p>" }),
            "workspace",
        ),
        (
            "create_tour",
            json!({ "title": "New", "text": "", "steps": [{ "title": "New", "text": "", "file": "house/a.ts" }] }),
            "project",
        ),
        (
            "change_tour",
            json!({ "revision": 1, "title": "New" }),
            "id",
        ),
        ("create_folder", json!({ "name": "New" }), "workspace"),
        ("sort_folder", json!({}), "project"),
        ("move", json!({ "id": there["document"] }), "project"),
        (
            "change_document",
            json!({ "revision": 1, "text": "New" }),
            "id",
        ),
        (
            "change_reminder",
            json!({ "revision": 1, "text": "New" }),
            "reminder",
        ),
        ("pin_note", json!({ "title": "New" }), "project"),
        ("pin", json!({ "page": "home" }), "id"),
        (
            "create_tracker",
            json!({ "name": "New", "key": "NEW", "uses_sprints": false }),
            "project",
        ),
        (
            "create_ticket",
            json!({ "kind": "task", "title": "New" }),
            "tracker",
        ),
        (
            "change_ticket",
            json!({ "title": "New", "revision": 1 }),
            "ticket",
        ),
        ("comment_on_ticket", json!({ "text": "New" }), "ticket"),
        ("claim_ticket", json!({}), "ticket"),
        (
            "rename_folder",
            json!({ "folder": there["folder"], "revision": 1, "name": "New" }),
            "project",
        ),
        (
            "change_pinned_note",
            json!({ "note": there["note"], "revision": 1, "title": "New" }),
            "project",
        ),
        ("list_questions", json!({}), "project"),
        (
            "read_question",
            json!({ "question": there["question"] }),
            "project",
        ),
        ("add_question", json!({ "question": "New?" }), "project"),
        (
            "change_question",
            json!({ "id": there["question"], "revision": 1, "question": "New?" }),
            "project",
        ),
        (
            "suggest_answer",
            json!({ "question": there["question"], "revision": 1, "answer": "New", "why": "" }),
            "project",
        ),
        ("unpin", json!({ "page": "home" }), "id"),
        (
            "change_page",
            json!({ "revision": 1, "title": "New" }),
            "id",
        ),
        (
            "draw_diagram",
            json!({ "revision": 1, "diagram": "flowchart LR\n a --> b" }),
            "id",
        ),
        (
            "change_canvas",
            json!({ "revision": 1, "title": "New" }),
            "id",
        ),
        (
            "change_tracker",
            json!({ "revision": 1, "name": "New" }),
            "id",
        ),
        ("plan_sprint", json!({ "goal": "New" }), "tracker"),
        (
            "change_sprint",
            json!({ "sprint": 1, "revision": 1, "goal": "New" }),
            "tracker",
        ),
        ("finish_sprint", json!({ "sprint": 1 }), "tracker"),
        ("release_ticket", json!({}), "ticket"),
        (
            "change_comment",
            json!({ "comment": own, "revision": 1, "text": "New" }),
            "ticket",
        ),
        ("add_criterion", json!({ "text": "New" }), "ticket"),
        (
            "tick_criterion",
            json!({ "criterion": own, "is_done": true }),
            "ticket",
        ),
        (
            "change_criterion",
            json!({ "criterion": own, "was": "Old", "text": "New" }),
            "ticket",
        ),
        (
            "link_pull_request",
            json!({ "number": 1, "repository": "acme/shop" }),
            "ticket",
        ),
        (
            "unlink_pull_request",
            json!({ "number": 1, "repository": "acme/shop" }),
            "ticket",
        ),
        ("link", json!({ "one": own }), "other"),
        ("unlink", json!({ "one": own }), "other"),
        (
            "report_status",
            json!({ "status": "working", "summary": "New" }),
            "about",
        ),
    ];
    // These name nothing that is there, or are tried above and below.
    let others = [
        "get_context",
        "list_projects",
        "search",
        "read_items",
        "create_scratch",
        "create_reminder",
        "ask_person",
        "wait_for_answer",
        // They go by what is open, of which get_context says nothing.
        "read_pull_request",
        "read_pull_request_file",
        "comment_on_pull_request",
        "change_review_comment",
    ];
    for action in strander_agents::actions::all() {
        let is_tried = tried.iter().any(|(tried, ..)| *tried == action.name);
        assert!(
            is_tried || others.contains(&action.name),
            "Try {} here",
            action.name
        );
    }
    for (action, takes, with) in tried {
        let mut is_understood = false;
        for name in &names {
            let mut takes = takes.clone();
            takes[with] = name.clone();
            let (is_done, text) = call(&app, action, takes.clone()).await;
            assert!(!is_done, "{action} {takes}: {text}");
            is_understood |= !text.contains("cannot read what was given");
            assert!(
                !text.to_lowercase().contains("secret"),
                "{action} {takes}: {text}"
            );
        }
        assert!(is_understood, "{action} takes something else by now");
    }
    assert_eq!(everything_in(&mac, mine).await, before);
    let scratch = call(&app, "create_scratch", json!({ "text": "Milk" })).await;
    let reminder = json!({ "text": "Milk", "day": "2027-01-11" });
    let reminder = call(&app, "create_reminder", reminder).await;
    for (is_done, text) in [scratch, reminder] {
        assert!(!is_done && text.contains("not let you"), "{text}");
    }

    let claude = AppName::parse("Claude Code").unwrap();
    mac.agents.allow_personal(&claude, true).await.unwrap();
    let read = done(&app, "read_item", json!({ "id": there["document"] })).await;
    assert_eq!(read["title"], "Secret document");
    let context = done(&app, "get_context", json!({})).await;
    assert_eq!(context["workspace"]["is_personal"], true);
    let all = done(&app, "list_projects", json!({})).await;
    assert_eq!(all["workspaces"][0]["is_personal"], true);
    assert_eq!(all["note"], Value::Null);
    let first = done(&app, "create_scratch", json!({ "text": "Milk" })).await;
    assert_eq!(first["title"], "scratch1");

    mac.agents.allow_personal(&claude, false).await.unwrap();
    assert!(
        !call(&app, "read_item", json!({ "id": first["id"] }))
            .await
            .0
    );
}

/// The person alone says what an app is told at its start too.
#[tokio::test]
async fn should_say_nothing_of_a_project_in_personal_at_the_start_of_an_app_without_it() {
    let mac = mac().await;
    fill_personal(&mac).await;
    let house = mac.folder.path().join("house");
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    tokio::join!(
        done(&app, "list_projects", json!({})),
        allow(&mac.agents, "Claude Code")
    );

    let told = told_in(&mac, &house).await;
    assert!(
        told.contains("in no project of Strander that you may use"),
        "{told}"
    );
    assert!(!told.contains("Secret"), "{told}");

    let claude = AppName::parse("Claude Code").unwrap();
    mac.agents.allow_personal(&claude, true).await.unwrap();
    let told = told_in(&mac, &house).await;
    assert!(
        told.contains("Secret house") && told.chars().count() < 4096,
        "{told}"
    );
}
