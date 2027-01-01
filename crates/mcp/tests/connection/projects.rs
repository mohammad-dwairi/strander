//! What is around the items: projects, folders and home pages.

use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::PinPage;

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
    let read = read_item(&app, &documents[0]).await;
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
    let first =
        json!({ "project": id, "id": documents[1], "into_folder": inside, "before": documents[0] });
    done(&app, "move", first).await;
    assert_eq!(titles().await[0].0, "One");

    let mut link = json!({ "one": documents[0], "other": documents[1] });
    done(&app, "link", link.clone()).await;
    let read = read_item(&app, &documents[0]).await;
    assert_eq!(read["linked"][0]["id"], documents[1]);
    link["is_linked"] = json!(false);
    done(&app, "link", link).await;
    let read = read_item(&app, &documents[0]).await;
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
    open_to_ai(&mac, mine, None, true).await;
    let takes = json!({ "text": "Call the bank", "day": "2027-01-11" });
    let (reminder, ()) = tokio::join!(
        done(&app, "create_reminder", takes),
        allow(&mac.agents, "Claude Code")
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
        allow(&mac.agents, "other-app")
    );
    assert!(!is_done && text.contains("not yours"), "{text}");
    done(&app, "undo_change", undo).await;
    assert_eq!(listed().await, Value::Null);

    let person = mac.records.list_reminders(mine).await.unwrap();
    assert!(person.is_empty());
}

#[tokio::test]
async fn should_say_what_the_person_put_on_the_home_pages() {
    let mac = mac().await;
    let (workspace, records) = (mac.workspace, &mac.records);
    let says = json!({ "title": "Version 2 is out", "text": "" });
    let says = serde_json::from_value(says).unwrap();
    let note = records.create_pinned_note(workspace, Some(mac.project), Id::new(), says);
    let note = note.await.unwrap();
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let takes = json!({ "project": mac.project, "title": "Notes", "text": "" });
    let (document, ()) = tokio::join!(
        done(&app, "create_document", takes),
        allow(&mac.agents, "Claude Code")
    );
    let id = serde_json::from_value(document["id"].clone()).unwrap();
    let pin = records.set_pin(workspace, Some(mac.project), id, PinPage::Home, true);
    pin.await.unwrap();

    let project = done(&app, "list_contents", json!({ "project": mac.project })).await;
    let [listed] = project["notes"].as_array().unwrap().as_slice() else {
        panic!("{project}")
    };
    assert_eq!(
        (&listed["id"], &listed["title"], &listed["by"]),
        (
            &json!(note.id),
            &json!("Version 2 is out"),
            &json!("a person")
        )
    );
    let home = done(&app, "list_contents", json!({ "workspace": workspace })).await;
    assert_eq!(home["notes"], json!([]));
    assert_eq!(
        home["pinned"],
        json!([{ "id": document["id"], "kind": "document", "title": "Notes", "project": mac.project }])
    );
    let skipped = json!({ "project": mac.project, "skip": u64::MAX });
    let rest = done(&app, "list_contents", skipped).await;
    assert_eq!(
        (&rest["items"], &rest["more_items"]),
        (&json!([]), &Value::Null)
    );
}
