//! What is around the items: projects, folders and home pages.

use serde_json::{Value, json};
use strander_core::foundation::values::Id;

use super::support::*;

#[tokio::test]
async fn should_build_a_project_around_the_work() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let project = json!({ "workspace": mac.workspace, "name": "Lighthouse", "color": "teal" });
    let (project, ()) = tokio::join!(
        done(&app, "create_project", project),
        allow(&mac.agents, "Claude Code")
    );
    assert_eq!(project["color"], "teal");
    let id = &project["id"];
    let words = json!({ "id": id, "revision": project["revision"], "description": "A story." });
    let project = done(&app, "change_project", words).await;
    assert_eq!(
        (&project["name"], &project["description"]),
        (&json!("Lighthouse"), &json!("A story."))
    );

    let folder = done(
        &app,
        "create_folder",
        json!({ "project": id, "name": "Drafts" }),
    )
    .await;
    let renamed = json!({ "project": id, "folder": folder["id"], "revision": folder["revision"], "name": "Notes" });
    done(&app, "rename_folder", renamed).await;
    let mut documents = Vec::new();
    for title in ["Two", "One"] {
        let takes =
            json!({ "project": id, "title": title, "text": title, "screens": "breaks_only" });
        documents.push(done(&app, "create_document", takes).await["id"].clone());
    }
    let read = done(&app, "read_item", json!({ "id": documents[0] })).await;
    assert_eq!(read["screens"], "breaks_only");
    for document in &documents {
        let into = json!({ "project": id, "id": document, "into_folder": folder["id"] });
        done(&app, "move", into).await;
    }
    let titles = async || {
        let items = done(&app, "list_contents", json!({ "project": id })).await["items"].clone();
        let of = |item: &Value| (item["title"].clone(), item["folder"].clone());
        items.as_array().unwrap().iter().map(of).collect::<Vec<_>>()
    };
    let inside = &folder["id"];
    assert_eq!(
        titles().await,
        [
            (json!("Two"), inside.clone()),
            (json!("One"), inside.clone())
        ]
    );
    let sorted = json!({ "project": id, "folder": inside });
    done(&app, "sort_folder", sorted).await;
    assert_eq!(titles().await[0].0, "One");

    // And back into an order of its own.
    let first =
        json!({ "project": id, "id": documents[0], "into_folder": inside, "before": documents[1] });
    done(&app, "move", first).await;
    assert_eq!(titles().await[0].0, "Two");

    let link = json!({ "one": documents[0], "other": documents[1] });
    done(&app, "link", link.clone()).await;
    done(&app, "unlink", link).await;
    let read = done(&app, "read_item", json!({ "id": documents[0] })).await;
    assert!(
        read["linked"]
            .as_array()
            .is_none_or(|linked| linked.is_empty()),
        "{read}"
    );

    let wrong = json!({ "project": id, "id": documents[0], "before": documents[1] });
    let (is_done, text) = call(&app, "move", wrong).await;
    assert!(!is_done && text.contains("before"), "{text}");
}

#[tokio::test]
async fn should_keep_reminders_for_the_person_and_take_back_only_its_own_changes() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let mine = personal(&mac).await;
    let takes = json!({ "text": "Call the bank", "day": "2027-01-11" });
    let (reminder, ()) = tokio::join!(
        done(&app, "create_reminder", takes),
        allow_with(&mac.agents, "Claude Code", true)
    );
    let later = json!({ "reminder": reminder["id"], "revision": reminder["revision"], "day": "2027-01-12", "time": "09:30" });
    let later = done(&app, "change_reminder", later).await;
    assert_eq!(
        (&later["day"], &later["time"], &later["text"]),
        (
            &json!("2027-01-12"),
            &json!("09:30"),
            &json!("Call the bank")
        )
    );

    let changes = async |app: &Running| {
        let takes = json!({ "workspace": mine });
        done(app, "list_changes", takes).await["changes"].clone()
    };
    let last = changes(&app).await[0].clone();
    assert_eq!(last["by"], "Claude Code");
    let undo = json!({ "change": last["change"] });
    done(&app, "undo_change", undo).await;
    let listed = async || {
        let takes = json!({ "workspace": mine });
        done(&app, "list_contents", takes).await["reminders"].clone()
    };
    assert_eq!(listed().await[0]["day"], "2027-01-11");
    assert_eq!(listed().await[0]["time"], Value::Null);

    let other = start(mac.folder.path(), "other-app").await;
    let first = changes(&app).await;
    let first = (first.as_array().unwrap().iter())
        .find(|one| one["did"]["do"] == "create")
        .unwrap()["change"]
        .clone();
    let undo = json!({ "change": first });
    let ((is_done, text), ()) = tokio::join!(
        call(&other, "undo_change", undo.clone()),
        allow_with(&mac.agents, "other-app", true)
    );
    assert!(!is_done && text.contains("not yours"), "{text}");
    done(&app, "undo_change", undo).await;
    assert_eq!(listed().await, Value::Null);

    let person = mac.records.list_reminders(mine).await.unwrap();
    assert!(person.is_empty());
}

#[tokio::test]
async fn should_put_pinned_notes_and_pins_on_the_home_pages() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let takes = json!({ "project": mac.project, "title": "Version 2 is out" });
    let (posted, ()) = tokio::join!(
        done(&app, "pin_note", takes),
        allow(&mac.agents, "Claude Code")
    );
    assert_eq!(
        (&posted["by"], &posted["text"]),
        (&json!("Claude Code"), &json!(""))
    );
    let listed = async |at: Value| done(&app, "list_contents", at).await["notes"].clone();
    assert_eq!(
        listed(json!({ "project": mac.project })).await,
        json!([posted])
    );
    assert_eq!(
        listed(json!({ "workspace": mac.workspace })).await,
        json!([])
    );

    let takes = json!({ "project": mac.project, "title": "Notes", "text": "" });
    let document = done(&app, "create_document", takes).await;
    let takes = json!({ "id": document["id"], "page": "home" });
    done(&app, "pin", takes.clone()).await;
    let home = done(&app, "list_contents", json!({ "workspace": mac.workspace })).await;
    assert_eq!(
        home["pinned"],
        json!([{ "id": document["id"], "kind": "document", "title": "Notes", "project": mac.project }])
    );
    done(&app, "unpin", takes).await;
    let home = done(&app, "list_contents", json!({ "workspace": mac.workspace })).await;
    assert_eq!(home["pinned"], json!([]));
    let skipped = json!({ "project": mac.project, "skip": u64::MAX });
    let rest = done(&app, "list_contents", skipped).await;
    assert_eq!(
        (&rest["items"], &rest["more_items"]),
        (&json!([]), &Value::Null)
    );

    let says = json!({ "title": "Code freeze", "text": "Until Friday" });
    let says = serde_json::from_value(says).unwrap();
    let own = (mac.records).create_pinned_note(mac.workspace, None, Id::new(), says);
    let own = own.await.unwrap();
    let takes = json!({ "workspace": mac.workspace, "note": own.id, "revision": 1, "text": "Until Monday" });
    let changed = done(&app, "change_pinned_note", takes.clone()).await;
    assert_eq!(
        (&changed["title"], &changed["text"], &changed["by"]),
        (
            &json!("Code freeze"),
            &json!("Until Monday"),
            &json!("a person")
        )
    );
    let (is_done, text) = call(&app, "change_pinned_note", takes).await;
    assert!(!is_done && text.contains("Read it again"), "{text}");
}
