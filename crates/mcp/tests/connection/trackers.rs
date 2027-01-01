//! Trackers and tickets, and several agents on one.

use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::AppName;

use super::support::*;

#[tokio::test]
async fn should_plan_and_follow_work_on_a_board() {
    let mac = mac().await;
    let at = strander_core::records::TrackerAt {
        workspace_id: mac.workspace,
        project_id: mac.project,
        id: Id::new(),
    };
    let key = strander_core::records::TrackerKey::parse("PAY").unwrap();
    let details = serde_json::from_value(json!({ "name": "Checkout", "usesSprints": false }));
    mac.records
        .create_tracker(at, key, details.unwrap())
        .await
        .unwrap();
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let tracker = at.id.to_string();

    let epic = json!({ "tracker": tracker, "kind": "epic", "title": "Speed" });
    let (epic, ()) = tokio::join!(
        done(&app, "create_ticket", epic),
        allow(&mac.agents, "Claude Code")
    );
    let story = json!({ "tracker": tracker, "kind": "story", "title": "Cache the rates",
        "description": "They change once a day.", "criteria": ["A second call is fast"],
        "epic": epic["ticket"], "priority": "high", "labels": ["speed"], "points": 3 });
    let story = done(&app, "create_ticket", story).await;
    assert_eq!(story["ticket"], "PAY-2");

    let board = done(&app, "read_tracker", json!({ "id": tracker })).await;
    let column = board["columns"][1]["name"].as_str().unwrap();
    let moved = json!({ "ticket": "pay-2", "column": column.to_uppercase(), "clear": ["points"] });
    assert_eq!(done(&app, "change_ticket", moved).await["column"], column);
    let (is_done, text) = call(
        &app,
        "change_ticket",
        json!({ "ticket": "PAY-2", "column": "Nowhere" }),
    )
    .await;
    assert!(!is_done && text.contains(column), "{text}");
    // Nothing is kept of what is refused, also when the core refuses only a part of it.
    let refused = json!({ "ticket": "PAY-2", "revision": story["revision"], "title": "New", "epic": "PAY-2" });
    assert!(!call(&app, "change_ticket", refused).await.0);
    let criteria = vec!["It works"; 101];
    let refused =
        json!({ "tracker": tracker, "kind": "task", "title": "New", "criteria": criteria });
    assert!(!call(&app, "create_ticket", refused).await.0);
    let board = done(&app, "read_tracker", json!({ "id": tracker })).await;
    assert_eq!(board["tickets"].as_array().unwrap().len(), 2);
    done(
        &app,
        "comment_on_ticket",
        json!({ "ticket": "PAY-2", "text": "Started." }),
    )
    .await;

    let read = done(&app, "read_ticket", json!({ "ticket": "PAY-2" })).await;
    assert_eq!(
        (&read["epic"], &read["priority"]),
        (&json!("PAY-1"), &json!("high"))
    );
    assert_eq!(read["title"], "Cache the rates");
    assert_eq!(read["points"], Value::Null);
    assert_eq!(read["comments"][0]["by"], "Claude Code");
    let criterion =
        json!({ "ticket": "PAY-2", "criterion": read["criteria"][0]["id"], "is_done": true });
    done(&app, "change_criterion", criterion.clone()).await;
    let mut reworded = criterion;
    reworded.as_object_mut().unwrap().remove("is_done");
    let (is_done, text) = call(&app, "change_criterion", reworded.clone()).await;
    assert!(!is_done && text.contains("is_done"), "{text}");
    reworded["text"] = json!("A second call takes 10 ms");
    let (is_done, text) = call(&app, "change_criterion", reworded.clone()).await;
    assert!(!is_done && text.contains("`was`"), "{text}");
    reworded["was"] = json!("A second call is fast");
    done(&app, "change_criterion", reworded).await;
    let read = done(&app, "read_ticket", json!({ "ticket": "PAY-2" })).await;
    assert_eq!(read["criteria"][0]["is_done"], true);
    assert_eq!(read["criteria"][0]["text"], "A second call takes 10 ms");
    let found = done(&app, "search", json!({ "words": "once a day" })).await;
    assert_eq!(found["found"][0]["ticket"], "PAY-2");
}

#[tokio::test]
async fn should_plan_and_run_sprints_in_a_tracker_that_it_created() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let takes =
        json!({ "project": mac.project, "name": "Payments", "key": "PAY", "uses_sprints": false });
    let (tracker, ()) = tokio::join!(
        done(&app, "create_tracker", takes.clone()),
        allow(&mac.agents, "Claude Code")
    );
    assert!(
        !call(&app, "create_tracker", takes).await.0,
        "the key is taken"
    );
    let id = &tracker["id"];
    let (is_done, text) = call(&app, "plan_sprint", json!({ "tracker": id })).await;
    assert!(!is_done && text.contains("without sprints"), "{text}");

    let change = json!({ "id": id, "revision": tracker["revision"], "name": "Paying", "uses_sprints": true,
        "rename_columns": [{ "column": tracker["columns"][0]["name"], "name": "Ready" }] });
    let tracker = done(&app, "change_tracker", change.clone()).await;
    assert_eq!(
        (&tracker["name"], &tracker["columns"][0]["name"]),
        (&json!("Paying"), &json!("Ready"))
    );
    assert!(!call(&app, "change_tracker", change).await.0, "it is newer");
    let twice = json!({ "id": id, "revision": tracker["revision"],
        "rename_columns": [{ "column": tracker["columns"][1]["name"], "name": "ready" }] });
    assert!(!call(&app, "change_tracker", twice).await.0);

    let sprint = tracker["sprints"][0].clone();
    let start_it = |more: Value| {
        let mut takes = json!({ "tracker": id, "sprint": sprint["sprint"], "revision": sprint["revision"], "start": true });
        takes
            .as_object_mut()
            .unwrap()
            .extend(more.as_object().unwrap().clone());
        takes
    };
    assert!(!call(&app, "change_sprint", start_it(json!({}))).await.0);
    let days =
        json!({ "goal": "Pay by card", "first_day": "2027-01-11", "last_day": "2027-01-24" });
    let running = done(&app, "change_sprint", start_it(days)).await;
    assert_eq!(running["sprints"][0]["state"], "running");
    let planned = done(&app, "plan_sprint", json!({ "tracker": id })).await;
    let next = &planned["sprints"][1]["sprint"];
    let task =
        json!({ "tracker": id, "kind": "task", "title": "Cards", "sprint": sprint["sprint"] });
    done(&app, "create_ticket", task).await;
    let finish = json!({ "tracker": id, "sprint": sprint["sprint"], "unfinished_into": next });
    done(&app, "finish_sprint", finish).await;
    let ticket = done(&app, "read_ticket", json!({ "ticket": "PAY-1" })).await;
    assert_eq!(&ticket["sprint"], next);

    done(
        &app,
        "comment_on_ticket",
        json!({ "ticket": "PAY-1", "text": "Startd." }),
    )
    .await;
    done(
        &app,
        "add_criterion",
        json!({ "ticket": "PAY-1", "text": "It pays" }),
    )
    .await;
    let read = done(&app, "read_ticket", json!({ "ticket": "PAY-1" })).await;
    let comment = &read["comments"][0];
    let better = json!({ "ticket": "PAY-1", "comment": comment["id"], "revision": comment["revision"], "text": "Started." });
    done(&app, "change_comment", better).await;
    let criterion = &read["criteria"][0];
    let reword = json!({ "ticket": "PAY-1", "criterion": criterion["id"], "was": "It pays", "text": "A card pays" });
    done(&app, "change_criterion", reword.clone()).await;
    assert!(!call(&app, "change_criterion", reword).await.0);
    let read = done(&app, "read_ticket", json!({ "ticket": "PAY-1" })).await;
    assert_eq!(
        (&read["comments"][0]["text"], &read["criteria"][0]["text"]),
        (&json!("Started."), &json!("A card pays"))
    );
}

/// A tracker with `count` tasks, for a team to work through, and the id of it.
async fn full_tracker(mac: &Mac, lead: &Running, count: usize) -> Value {
    let takes =
        json!({ "project": mac.project, "name": "Payments", "key": "PAY", "uses_sprints": false });
    let (tracker, ()) = tokio::join!(
        done(lead, "create_tracker", takes),
        allow(&mac.agents, "Claude Code")
    );
    for number in 1..=count {
        let task = json!({ "tracker": tracker["id"], "kind": "task", "title": format!("Task {number}"),
            "description": format!("Do {number}. {}", "Word ".repeat(400)), "criteria": ["It works"] });
        done(lead, "create_ticket", task).await;
    }
    tracker["id"].clone()
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn should_let_a_team_work_through_a_tracker_without_two_on_one_ticket() {
    const TICKETS: usize = 24;
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let lead = start(mac.folder.path(), "claude-code").await;
    let tracker = full_tracker(&mac, &lead, TICKETS).await;
    let whole = json!({ "id": tracker, "with_details": true });
    let before = done(&lead, "read_tracker", whole).await;

    // Six agents by connections of their own, and two that share one and say who they are.
    let shared = std::sync::Arc::new(start(mac.folder.path(), "claude-code").await);
    let mut team = tokio::task::JoinSet::new();
    for number in 0..8 {
        let app = match number < 6 {
            true => std::sync::Arc::new(start(mac.folder.path(), "claude-code").await),
            false => shared.clone(),
        };
        team.spawn(async move {
            let me = format!("Agent {number}");
            let mut mine = Vec::new();
            // Each tries every one, in the same order, so they meet all the time.
            for ticket in 1..=TICKETS {
                let ticket = format!("PAY-{ticket}");
                let takes = json!({ "ticket": ticket, "agent": me });
                if !call(&app, "claim_ticket", takes).await.0 {
                    continue;
                }
                let read = json!({ "ticket": ticket, "agent": me });
                let read = done(&app, "read_ticket", read).await;
                assert_eq!(read["taken_by"], format!("Claude Code ({me})"));
                let tick = json!({ "ticket": ticket, "criterion": read["criteria"][0]["id"], "is_done": true, "agent": me });
                done(&app, "change_criterion", tick).await;
                let text = json!({ "ticket": ticket, "text": "It works now.", "agent": me });
                done(&app, "comment_on_ticket", text).await;
                let finish = json!({ "ticket": ticket, "column": "Done", "agent": me });
                done(&app, "change_ticket", finish).await;
                mine.push(ticket);
            }
            mine
        });
    }
    let mut all: Vec<_> = team.join_all().await.concat();

    all.sort();
    let count = all.len();
    all.dedup();
    assert_eq!((count, all.len()), (TICKETS, TICKETS), "each once: {all:?}");
    let news = json!({ "id": tracker, "changed_since": before["as_of"], "with_details": true });
    let mut news = done(&lead, "read_tracker", news).await;
    let mut tickets = news["tickets"].as_array().unwrap().clone();
    while news.get("next_after").is_some() {
        let next = json!({ "id": tracker, "changed_since": before["as_of"], "with_details": true, "after": news["next_after"] });
        news = done(&lead, "read_tracker", next).await;
        tickets.extend(news["tickets"].as_array().unwrap().iter().cloned());
    }
    assert_eq!(tickets.len(), TICKETS);
    for ticket in &tickets {
        assert_eq!(ticket["column"], "Done", "{ticket}");
        assert_eq!(ticket["criteria"][0]["is_done"], true);
        let comments = ticket["comments"].as_array().unwrap();
        assert_eq!(comments.len(), 1, "{ticket}");
        let by = comments[0]["by"].as_str().unwrap();
        assert!(by.starts_with("Claude Code (Agent "), "{by}");
        assert!(ticket.get("taken_by").is_none());
    }
    let state = mac.agents.look().await;
    assert!(state.claims.is_empty());
    assert_eq!(state.waiting, []);
}

#[tokio::test]
async fn should_give_a_whole_tracker_in_parts_that_say_what_is_left() {
    const TICKETS: usize = 40;
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let tracker = full_tracker(&mac, &app, TICKETS).await;

    let mut names = Vec::new();
    let mut takes = json!({ "id": tracker, "with_details": true });
    loop {
        let part = done(&app, "read_tracker", takes.clone()).await;
        // With more, Claude Code puts the answer into a file.
        let (length, is_last) = (
            part.to_string().chars().count(),
            part.get("next_after").is_none(),
        );
        assert!(length < 50_000 && (is_last || length > 35_000), "{length}");
        for ticket in part["tickets"].as_array().unwrap() {
            assert!(ticket["description"].as_str().unwrap().len() > 2000);
            assert_eq!(ticket["criteria"][0]["text"], "It works");
            names.push(ticket["ticket"].as_str().unwrap().to_owned());
        }
        if part.get("next_after").is_none() {
            assert!(part.get("more_tickets").is_none());
            break;
        }
        assert_eq!(part["more_tickets"], TICKETS - names.len());
        // Somebody finishes one that was read, which leaves none of the others out.
        let finish = json!({ "ticket": names[names.len() - 2], "column": "Done" });
        done(&app, "change_ticket", finish).await;
        takes["after"] = part["next_after"].clone();
    }
    let every: Vec<_> = (1..=TICKETS)
        .map(|number| format!("PAY-{number}"))
        .collect();
    assert_eq!(names, every);

    let all = done(
        &app,
        "read_tracker",
        json!({ "id": tracker, "with_done": true }),
    )
    .await;
    let quiet = json!({ "id": tracker, "changed_since": all["as_of"] });
    let quiet = done(&app, "read_tracker", quiet).await;
    assert_eq!(quiet["tickets"], json!([]));
    let words = json!({ "ticket": "PAY-3", "text": "Look at this." });
    done(&app, "comment_on_ticket", words).await;
    let news = json!({ "id": tracker, "changed_since": quiet["as_of"] });
    let news = done(&app, "read_tracker", news).await;
    let names: Vec<_> = (news["tickets"].as_array().unwrap().iter())
        .map(|ticket| ticket["ticket"].clone())
        .collect();
    assert_eq!(names, ["PAY-3"]);
}

#[tokio::test]
async fn should_free_a_ticket_when_it_is_given_back_or_its_agent_goes() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let lead = start(mac.folder.path(), "claude-code").await;
    full_tracker(&mac, &lead, 2).await;
    let take = |ticket: &str, agent: &str| json!({ "ticket": ticket, "agent": agent });
    done(&lead, "claim_ticket", take("PAY-1", "One")).await;

    // Also one that gives the same name is another one, for all that Strander knows.
    for agent in ["One", "Two"] {
        let (is_done, text) = call(&lead, "claim_ticket", take("PAY-1", agent)).await;
        assert!(!is_done && text.contains("Claude Code (One) has"), "{text}");
    }
    let other = start(mac.folder.path(), "codex-mcp-client").await;
    let ((is_done, _), ()) = tokio::join!(
        call(&other, "release_ticket", json!({ "ticket": "PAY-1" })),
        allow(&mac.agents, "Codex")
    );
    assert!(!is_done);
    done(&lead, "release_ticket", json!({ "ticket": "PAY-1" })).await;
    done(&lead, "claim_ticket", take("PAY-1", "Two")).await;

    done(&other, "claim_ticket", json!({ "ticket": "PAY-2" })).await;
    assert_eq!(mac.agents.look().await.claims.len(), 2);
    other.cancel().await.unwrap();
    see(&mac.agents, |state| state.claims.len() == 1).await;
    let (is_done, text) = call(&lead, "claim_ticket", take("PAY-2", "One")).await;
    assert!(!is_done && text.contains("under way"), "{text}");
    let resumed = json!({ "ticket": "PAY-2", "agent": "One", "resume": true });
    done(&lead, "claim_ticket", resumed).await;

    let shown = mac.agents.look().await;
    let names: Vec<_> = shown
        .agents
        .iter()
        .map(|agent| agent.app.as_str())
        .collect();
    assert!(names.contains(&"Claude Code (One)") && names.contains(&"Claude Code (Two)"));
    let (is_done, text) = call(&lead, "claim_ticket", take("PAY-2", "")).await;
    assert!(!is_done && text.contains("`agent`"), "{text}");

    // Whom the person takes off the list has nothing any more, although it is still there.
    assert_eq!(shown.claims.len(), 2);
    let claude = AppName::parse("Claude Code").unwrap();
    assert_eq!(mac.agents.forget(&claude).await.unwrap().claims, []);
}
