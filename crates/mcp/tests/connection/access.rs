//! Whether an app gets in.

use serde_json::json;
use std::os::unix::fs::PermissionsExt;
use strander_core::records::AppName;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::UnixStream;

use super::support::*;

#[tokio::test]
async fn should_do_nothing_until_the_person_turns_it_on_and_allows_the_app() {
    let mac = mac().await;
    let app = start(mac.folder.path(), "claude-code").await;

    // Every action is offered while Strander does not answer.
    let tools = app.list_all_tools().await.unwrap();
    assert!(tools.iter().any(|tool| tool.name == "read_items"));
    let (is_done, text) = call(&app, "list_projects", json!({})).await;
    assert!(!is_done && text.contains("AI access"), "{text}");

    mac.agents.turn(true).await.unwrap();
    let (answer, ()) = tokio::join!(
        done(&app, "list_projects", json!({})),
        allow(&mac.agents, "Claude Code")
    );
    assert_eq!(answer["workspaces"][0]["projects"][0]["name"], "Payments");

    let state = mac.agents.look().await;
    assert_eq!(state.agents.len(), 1);
    assert_eq!(state.allowed[0].name.as_str(), "Claude Code");

    // It is not asked again, also not by the next Strander.
    drop(mac.agents);
    let next = agents(mac.folder.path(), &mac.records);
    see(&next, |state| state.is_on).await;
    let app = start(mac.folder.path(), "claude-code").await;
    done(&app, "list_projects", json!({})).await;
}

#[tokio::test]
async fn should_ask_once_more_when_the_app_can_do_more_than_was_allowed() {
    let mac = mac().await;
    let file = mac.folder.path().join("agents.json");
    let old = json!({ "version": 3, "isOn": true,
        "allowed": [{ "name": "Claude Code", "allowedAt": "2026-12-20T10:00:00Z", "covers": 1,
            "usesPersonal": false }] });
    std::fs::write(&file, old.to_string()).unwrap();
    mac.agents.start().await;
    let claude = AppName::parse("Claude Code").unwrap();
    let decide = async |is_allowed| {
        let state = see(&mac.agents, |state| !state.waiting.is_empty()).await;
        assert_eq!(state.agents, [], "it did nothing yet");
        mac.agents
            .decide(claude.clone(), is_allowed, false)
            .await
            .unwrap();
        state.waiting[0].covered
    };

    // Not to allow it takes the approval of before away too.
    let app = start(mac.folder.path(), "claude-code").await;
    let ((is_done, _), covered) =
        tokio::join!(call(&app, "list_projects", json!({})), decide(false));
    assert_eq!((is_done, covered), (false, Some(1)));
    assert!(mac.agents.look().await.allowed.is_empty());

    let app = start(mac.folder.path(), "claude-code").await;
    let (_, covered) = tokio::join!(done(&app, "list_projects", json!({})), decide(true));
    assert_eq!(covered, None);
    let app = start(mac.folder.path(), "claude-code").await;
    done(&app, "list_projects", json!({})).await;
    assert_eq!(mac.agents.look().await.allowed.len(), 1);
}

#[tokio::test]
async fn should_refuse_an_app_for_as_long_as_it_runs_when_the_person_says_no() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let refuse = async {
        see(&mac.agents, |state| !state.waiting.is_empty()).await;
        mac.agents
            .decide(AppName::parse("Claude Code").unwrap(), false, false)
            .await
            .unwrap();
    };

    let ((is_done, text), ()) = tokio::join!(call(&app, "list_projects", json!({})), refuse);
    assert!(!is_done && text.contains("did not allow"), "{text}");
    assert!(!call(&app, "list_projects", json!({})).await.0);

    let state = mac.agents.look().await;
    assert!(state.allowed.is_empty() && state.agents.is_empty() && state.waiting.is_empty());
}

#[tokio::test]
async fn should_end_every_connection_when_it_is_turned_off_and_begin_anew_after() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    tokio::join!(
        done(&app, "list_projects", json!({})),
        allow(&mac.agents, "Claude Code")
    );

    let state = mac.agents.turn(false).await.unwrap();
    assert!(!state.is_on && state.agents.is_empty());
    assert!(!mac.folder.path().join("agents.sock").exists());
    assert!(!call(&app, "list_projects", json!({})).await.0);

    mac.agents.turn(true).await.unwrap();
    done(&app, "list_projects", json!({})).await;

    // Without its name on the list it has to ask again.
    mac.agents
        .forget(&AppName::parse("Claude Code").unwrap())
        .await
        .unwrap();
    tokio::join!(
        done(&app, "list_projects", json!({})),
        allow(&mac.agents, "Claude Code")
    );
}

#[tokio::test]
async fn should_open_its_socket_to_the_person_alone_and_end_with_whoever_says_nonsense() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let socket = mac.folder.path().join("agents.sock");
    let mode = std::fs::metadata(&socket).unwrap().permissions().mode();
    assert_eq!(mode & 0o777, 0o600);

    for nonsense in ["GET / HTTP/1.1\r\n\r\n", "{\"say\":\"call\",\"id\":1}\n"] {
        let mut stream = UnixStream::connect(&socket).await.unwrap();
        stream.write_all(nonsense.as_bytes()).await.unwrap();
        let mut answer = Vec::new();
        stream.read_to_end(&mut answer).await.ok();
        assert!(answer.is_empty());
    }
    let old = "{\"say\":\"hello\",\"version\":0,\"app\":\"Old\",\"patience\":1}\n{\"say\":\"call\",\"id\":1,\"action\":\"list_projects\",\"arguments\":{}}\n";
    let mut stream = UnixStream::connect(&socket).await.unwrap();
    stream.write_all(old.as_bytes()).await.unwrap();
    let mut answer = vec![0; 1000];
    let length = stream.read(&mut answer).await.unwrap();
    assert!(String::from_utf8_lossy(&answer[..length]).contains("Start the app again"));
}
