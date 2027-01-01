//! The pull request that the person has open.

use serde_json::{Value, json};
use std::fs;
use std::process::Command;
use strander_core::foundation::values::Id;
use strander_core::records::FolderOnMac;

use super::support::*;

const BASE: &str = "4f1c2ab84f1c2ab84f1c2ab84f1c2ab84f1c2ab8";

const HEAD: &str = "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b";

/// A codebase of a repository on GitHub, and a `gh` that knows one pull request of it and writes down what it is asked.
async fn with_pull_request(mac: &Mac, is_allowed: bool) -> Id {
    let folder = mac.folder.path();
    let code = folder.join("shop");
    fs::create_dir(&code).unwrap();
    for args in [
        &["init", "-q"][..],
        &[
            "remote",
            "add",
            "origin",
            "https://github.com/acme/shop.git",
        ],
    ] {
        let git = Command::new("git").args(args).current_dir(&code).status();
        assert!(git.unwrap().success());
    }
    let id = Id::new();
    let own = folder.join("nothing");
    let place = FolderOnMac::choose(&code, "/nowhere".as_ref(), &[&own]).unwrap();
    let linked = mac
        .records
        .link_codebase(mac.workspace, mac.project, id, place);
    linked.await.unwrap();
    if is_allowed {
        let shop = Some(serde_json::from_value(json!("acme/shop")).unwrap());
        let allowed = mac
            .records
            .allow_pull_requests(mac.workspace, mac.project, id, shop);
        allowed.await.unwrap();
    }
    let nothing = json!({ "pageInfo": {}, "nodes": [] });
    let pull = json!({ "data": { "repository": { "pullRequest": {
        "number": 128, "title": "Keep the connection open", "author": { "login": "lena" }, "viewerDidAuthor": false,
        "createdAt": "2026-12-26T08:00:00Z", "state": "OPEN", "isDraft": false, "body": "It was slow.",
        "isCrossRepository": false, "headRepositoryOwner": { "login": "acme" }, "headRefName": "keep", "headRefOid": HEAD,
        "baseRefName": "main", "baseRefOid": BASE, "mergeable": "MERGEABLE", "reviewDecision": null, "additions": 1,
        "deletions": 1, "changedFiles": 1, "statusCheckRollup": null, "commits": nothing, "comments": nothing,
        "reviews": nothing, "reviewThreads": nothing } } } });
    let files = json!([{ "filename": "src/pay.ts", "status": "modified", "previous_filename": null, "additions": 1,
        "deletions": 1, "hunks": [[17, 3, 17, 3]] }]);
    let patch = json!({ "count": 1, "patch": "@@ -17,3 +17,3 @@\n same\n-old\n+new\n last" });
    for (name, answer) in [
        ("pull", pull),
        ("parted", json!({ "sha": BASE })),
        ("files", files),
        ("patch", patch),
    ] {
        fs::write(folder.join(name), answer.to_string()).unwrap();
    }
    let script = r#"#!/bin/sh
cd "$(dirname "$0")"
echo "$*" >> asked
case "$*" in
  *graphql*) cat > /dev/null; cat pull ;;
  */compare/*) cat parted ;;
  *"count: length"*) cat patch ;;
  *) cat files ;;
esac
"#;
    put_program(&folder.join("gh"), script);
    id
}

#[tokio::test]
async fn should_draft_comments_in_the_open_pull_request_and_send_nothing() {
    let mac = mac().await;
    let codebase = with_pull_request(&mac, true).await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    mac.agents.note_open("main", open_now(&mac, Value::Null));
    let ((is_done, text), ()) = tokio::join!(
        call(&app, "read_pull_request", json!({})),
        allow(&mac.agents, "Claude Code")
    );
    assert!(!is_done && text.contains("no pull request open"), "{text}");
    assert!(!mac.folder.path().join("asked").exists());

    let place = json!({ "codebaseId": codebase, "number": 128 });
    mac.agents.note_open("main", open_now(&mac, place));
    let context = done(&app, "get_context", json!({})).await;
    assert_eq!(context["pull_request"]["number"], 128);
    assert_eq!(
        context["codebase"]["links_start_with"],
        "strander://code/shop/"
    );
    let read = done(&app, "read_pull_request", json!({})).await;
    assert_eq!((&read["head"], &read["base"]), (&json!(HEAD), &json!(BASE)));
    assert_eq!(read["files"][0]["path"], "src/pay.ts");
    let path = json!({ "path": "src/pay.ts" });
    let file = done(&app, "read_pull_request_file", path).await;
    assert!(file["lines"].as_str().unwrap().contains("         18 +new"));

    let comment = |line: u32, is_before: bool| json!({ "path": "src/pay.ts", "line": line, "is_before": is_before, "text": "Why?" });
    // One that GitHub would refuse keeps the others out too.
    for (comments, says) in [
        (json!([comment(18, false), comment(20, false)]), "Line 20"),
        (
            json!([{ "path": "src/cart.ts", "line": 1, "text": "Why?" }]),
            "does not change",
        ),
        (json!([]), "1 to 20"),
    ] {
        let takes = json!({ "head": HEAD, "comments": comments });
        let (is_done, text) = call(&app, "comment_on_pull_request", takes).await;
        assert!(!is_done && text.contains(says), "{text}");
    }
    let (is_done, text) = call(
        &app,
        "comment_on_pull_request",
        json!({ "head": BASE, "comments": [comment(18, false)] }),
    )
    .await;
    assert!(!is_done && text.contains("other commits"), "{text}");
    let takes = json!({ "head": HEAD, "comments": [comment(18, false), comment(18, true)] });
    let drafted = done(&app, "comment_on_pull_request", takes).await;

    let read = done(&app, "read_pull_request", json!({})).await;
    let comments = &read["review_not_sent"]["comments"];
    assert_eq!(comments.as_array().unwrap().len(), 2);
    assert_eq!(
        (&comments[0]["by"], &comments[1]["is_before"]),
        (&json!("Claude Code"), &json!(true))
    );
    let change = json!({ "comment": drafted["drafted"][0], "revision": 1, "text": "Why twice?" });
    done(&app, "change_review_comment", change).await;

    // The person sees each in Activity, and the app takes back what it does not mean any more.
    let changes = done(&app, "list_changes", json!({ "project": mac.project })).await;
    let changes = changes["changes"].as_array().unwrap();
    let created: Vec<_> = (changes.iter())
        .filter(|change| change["did"]["do"] == "comment")
        .collect();
    assert_eq!(created.len(), 2, "{changes:?}");
    done(
        &app,
        "undo_change",
        json!({ "change": created[0]["change"] }),
    )
    .await;
    let read = done(&app, "read_pull_request", json!({})).await;
    let left = read["review_not_sent"]["comments"]
        .as_array()
        .unwrap()
        .clone();
    assert_eq!((left.len(), &left[0]["text"]), (1, &json!("Why twice?")));

    let asked = fs::read_to_string(mac.folder.path().join("asked")).unwrap();
    assert!(!asked.contains("/reviews"), "{asked}");
}

#[tokio::test]
async fn should_ask_github_nothing_for_an_app_before_the_person_turned_it_on() {
    let mac = mac().await;
    let codebase = with_pull_request(&mac, false).await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    mac.agents.note_open(
        "main",
        open_now(&mac, json!({ "codebaseId": codebase, "number": 128 })),
    );

    let ((is_done, text), ()) = tokio::join!(
        call(&app, "read_pull_request", json!({})),
        allow(&mac.agents, "Claude Code")
    );

    assert!(!is_done && text.contains("did not turn this on"), "{text}");
    assert!(!mac.folder.path().join("asked").exists());
}

#[tokio::test]
async fn should_link_a_ticket_to_a_pull_request_and_ask_github_nothing() {
    let mac = mac().await;
    let codebase = with_pull_request(&mac, true).await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let (tracker, ()) = tokio::join!(
        done(
            &app,
            "create_tracker",
            json!({ "project": mac.project, "name": "Shop", "key": "SHOP", "uses_sprints": false })
        ),
        allow(&mac.agents, "Claude Code")
    );
    let new = json!({ "tracker": tracker["id"], "kind": "task", "title": "Keep it open" });
    done(&app, "create_ticket", new).await;
    let to = |number: u32| json!({ "ticket": "SHOP-1", "number": number });
    let links = async || {
        let read = done(&app, "read_ticket", json!({ "ticket": "SHOP-1" })).await;
        read["pull_requests"].clone()
    };
    let shop = json!([{ "repository": "acme/shop", "number": 128 }]);

    for _ in 0..2 {
        let linked = done(&app, "link_pull_request", to(128)).await;
        assert_eq!(linked["pull_requests"], shop);
    }
    // GitHub would refuse the question about all links for a number that it cannot count to.
    for number in [0, 3_000_000_000] {
        let (is_done, text) = call(&app, "link_pull_request", to(number)).await;
        assert!(!is_done && text.contains("no pull request"), "{text}");
    }
    let mut elsewhere = to(7);
    elsewhere["repository"] = json!("else/where");
    let (is_done, text) = call(&app, "link_pull_request", elsewhere).await;
    assert!(!is_done && text.contains("acme/shop"), "{text}");
    assert_eq!(links().await, shop);

    let changes = done(&app, "list_changes", json!({ "project": mac.project })).await;
    let change = &changes["changes"][0];
    assert_eq!(change["did"]["do"], "link", "{changes}");
    done(&app, "undo_change", json!({ "change": change["change"] })).await;
    assert_eq!(links().await, Value::Null);

    // What is linked can be taken away also when the person turned this off, and nothing is linked then.
    let mut named = to(128);
    named["repository"] = json!("Acme/Shop");
    done(&app, "link_pull_request", named).await;
    let off = mac
        .records
        .allow_pull_requests(mac.workspace, mac.project, codebase, None);
    off.await.unwrap();
    let (is_done, text) = call(&app, "link_pull_request", to(129)).await;
    assert!(!is_done && text.contains("did not turn this on"), "{text}");
    let mut away = to(128);
    away["is_linked"] = json!(false);
    let left = done(&app, "link_pull_request", away.clone()).await;
    assert_eq!(left["pull_requests"], json!([]));
    let (is_done, text) = call(&app, "link_pull_request", away).await;
    assert!(!is_done && text.contains("not linked"), "{text}");

    assert!(!mac.folder.path().join("asked").exists());
}

#[tokio::test]
async fn should_make_a_tour_of_a_pull_request_and_ask_github_nothing() {
    let mac = mac().await;
    let codebase = with_pull_request(&mac, true).await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let tour = |steps: Value| {
        json!({ "project": mac.project, "title": "Keep it open", "text": "It was slow.", "pull_request": 128,
            "commit": HEAD, "base": BASE, "steps": steps })
    };
    let step = |is_before: bool| json!({ "title": "It stays", "text": "", "file": "shop/src/pay.ts", "first_line": 18, "is_before": is_before });
    let (made, ()) = tokio::join!(
        done(&app, "create_tour", tour(json!([step(false), step(true)]))),
        allow(&mac.agents, "Claude Code")
    );
    let read = read_item(&app, &made["id"]).await;
    assert_eq!(
        (&read["repository"], &read["pull_request"]),
        (&json!("acme/shop"), &json!(128))
    );
    let steps = &read["steps"];
    assert_eq!(
        (&steps[0]["commit"], &steps[0]["is_before"]),
        (&json!(HEAD), &Value::Null)
    );
    assert_eq!(
        (&steps[1]["commit"], &steps[1]["is_before"]),
        (&json!(BASE), &json!(true))
    );
    let of = async |number: u32| {
        let shop = serde_json::from_value(json!("acme/shop")).unwrap();
        let tours =
            mac.records
                .list_tours_of_pull_request(mac.workspace, mac.project, shop, number);
        tours.await.unwrap().len()
    };
    assert_eq!((of(128).await, of(7).await), (1, 0));

    // Lines that were taken out stay counted before the change.
    const NEWER: &str = "0123456789abcdef0123456789abcdef01234567";
    let change = json!({ "id": made["id"], "revision": 1, "base": NEWER, "change_steps": [{ "step": 2, "first_line": 20 }] });
    done(&app, "change_tour", change).await;
    let read = read_item(&app, &made["id"]).await;
    let second = &read["steps"][1];
    assert_eq!(
        (&second["commit"], &second["is_before"]),
        (&json!(NEWER), &json!(true))
    );

    let mut no_head = tour(json!([step(false)]));
    no_head["commit"] = Value::Null;
    let mut no_base = tour(json!([step(true)]));
    no_base["base"] = Value::Null;
    let mut of_none = tour(json!([step(true)]));
    of_none["pull_request"] = Value::Null;
    let mut elsewhere = tour(json!([step(false)]));
    elsewhere["repository"] = json!("else/where");
    for (takes, why) in [
        (no_head, "`head`"),
        (no_base, "`base`"),
        (of_none, "is_before"),
        (elsewhere, "acme/shop"),
    ] {
        let (is_done, text) = call(&app, "create_tour", takes).await;
        assert!(!is_done && text.contains(why), "{text}");
    }
    let off = mac
        .records
        .allow_pull_requests(mac.workspace, mac.project, codebase, None);
    off.await.unwrap();
    let (is_done, text) = call(&app, "create_tour", tour(json!([step(false)]))).await;
    assert!(!is_done && text.contains("did not turn this on"), "{text}");
    assert!(!mac.folder.path().join("asked").exists());
}
