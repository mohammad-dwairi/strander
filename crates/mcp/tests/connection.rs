//! An AI app, its helper and the open Strander, all with the real protocol and the real socket between them.
#![cfg(unix)]

use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::time::Duration;

use rmcp::model::{
    CallToolRequestParams, ClientCapabilities, ClientConfig, GetSkillRequestParams, Implementation,
    ReadResourceRequestParams, SkillResources,
};
use rmcp::service::{RoleClient, RunningService};
use rmcp::{ClientHandler, ServiceExt};
use serde_json::{Value, json};
use strander_agents::{AgentStatus, Agents, AgentsState, Answer, Helper};
use strander_core::records::{AppName, ProjectDetails, Records};
use strander_core::values::{Id, Line, Text};
use strander_mcp::Server;
use tempfile::TempDir;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::UnixStream;

struct Mac {
    folder: TempDir,
    records: Records,
    agents: Agents,
    project: Id,
    workspace: Id,
}

struct App(&'static str);

impl ClientHandler for App {
    fn get_info(&self) -> ClientConfig {
        ClientConfig::new(
            ClientCapabilities::default(),
            Implementation::new(self.0, "1.0.0"),
        )
    }
}

type Running = RunningService<RoleClient, App>;

async fn mac() -> Mac {
    mac_with(Id::new(), Id::new()).await
}

async fn mac_with(workspace: Id, project: Id) -> Mac {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Personal").unwrap();
    records.create_workspace(workspace, name).await.unwrap();
    let details = ProjectDetails {
        name: Line::parse("Payments").unwrap(),
        description: Text::default(),
    };
    records
        .create_project(workspace, project, details)
        .await
        .unwrap();
    let agents = agents(folder.path(), &records);
    Mac {
        folder,
        records,
        agents,
        project,
        workspace,
    }
}

fn agents(folder: &Path, records: &Records) -> Agents {
    let helper = Helper::new("strander-mcp".into(), None, "io.dwairi.strander");
    Agents::new(records.clone(), folder, helper)
}

async fn start(folder: &Path, name: &'static str) -> Running {
    let (app, helper) = tokio::io::duplex(1 << 20);
    let server = Server::new(folder);
    tokio::spawn(async move { server.serve(helper).await.unwrap().waiting().await });
    App(name).serve(app).await.unwrap()
}

/// What an action says, and whether it was done.
async fn call(app: &Running, name: &'static str, takes: Value) -> (bool, String) {
    let takes = takes.as_object().unwrap().clone();
    let result = app
        .call_tool(CallToolRequestParams::new(name).with_arguments(takes))
        .await
        .unwrap();
    let text = result.content[0].as_text().unwrap().text.clone();
    (result.is_error != Some(true), text)
}

async fn done(app: &Running, name: &'static str, takes: Value) -> Value {
    let (is_done, text) = call(app, name, takes).await;
    assert!(is_done, "{name}: {text}");
    serde_json::from_str(&text).unwrap()
}

/// Waits until the person sees what `is_there` looks for.
async fn see(agents: &Agents, is_there: impl Fn(&AgentsState) -> bool) -> AgentsState {
    let mut state = agents.look().await;
    let wait = async {
        while !is_there(&state) {
            state = agents.watch(state.version).await;
        }
        state
    };
    tokio::time::timeout(Duration::from_secs(10), wait)
        .await
        .expect("it is never seen")
}

async fn allow(agents: &Agents, name: &str) {
    see(agents, |state| !state.waiting.is_empty()).await;
    agents
        .decide(AppName::parse(name).unwrap(), true)
        .await
        .unwrap();
}

#[tokio::test]
async fn should_do_nothing_until_the_person_turns_it_on_and_allows_the_app() {
    let mac = mac().await;
    let app = start(mac.folder.path(), "claude-code").await;

    // Every action is offered while Strander does not answer.
    let tools = app.list_all_tools().await.unwrap();
    assert!(tools.iter().any(|tool| tool.name == "read_item"));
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
async fn should_refuse_an_app_for_as_long_as_it_runs_when_the_person_says_no() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let refuse = async {
        see(&mac.agents, |state| !state.waiting.is_empty()).await;
        mac.agents
            .decide(AppName::parse("Claude Code").unwrap(), false)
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
    let reminder = json!({ "text": "Call the bank", "day": "2027-01-11" });
    let reminder = serde_json::from_value(reminder).unwrap();
    let reminder = mac.records.create_reminder(id, Id::new(), reminder).await;
    reminder.unwrap();
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let in_project = json!({ "project": id, "title": "Story", "text": "A lighthouse." });
    tokio::join!(
        done(&app, "create_document", in_project),
        allow(&mac.agents, "Claude Code")
    );
    let personal = json!({ "workspace": id, "title": "Diary", "text": "Mine." });
    done(&app, "create_document", personal).await;
    let scratch = json!({ "workspace": id, "text": "Buy milk" });
    done(&app, "create_scratch", scratch.clone()).await;
    let second = done(&app, "create_scratch", scratch).await;
    assert_eq!(second["title"], "scratch2");
    let more = json!({ "id": second["id"], "revision": 1, "text": "Buy milk and bread" });
    done(&app, "change_document", more).await;

    let titles = |contents: &Value| -> Vec<String> {
        let items = contents["items"].as_array().unwrap().iter();
        items
            .map(|item| item["title"].as_str().unwrap().to_owned())
            .collect()
    };
    let project = done(&app, "list_contents", json!({ "project": id })).await;
    assert_eq!(titles(&project), ["Story"]);
    let personal = done(&app, "list_contents", json!({ "workspace": id })).await;
    let mut personal_titles = titles(&personal);
    personal_titles.sort();
    assert_eq!(personal_titles, ["Diary", "scratch1", "scratch2"]);
    assert_eq!(personal["reminders"][0]["text"], "Call the bank");

    for unclear in [json!({}), json!({ "project": id, "workspace": id })] {
        let (is_done, text) = call(&app, "list_contents", unclear).await;
        assert!(!is_done && text.contains("either"), "{text}");
    }
    let wrong = json!({ "project": second["id"] });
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

    let read = done(&app, "read_item", json!({ "id": document["id"] })).await;
    assert_eq!(read["text"], "One two.\n\nthree.");
}

#[tokio::test]
async fn should_ask_the_person_and_go_on_with_the_answer() {
    let mac = mac().await;
    mac.agents.turn(true).await.unwrap();
    let app = start(mac.folder.path(), "claude-code").await;
    let asks = json!({ "question": "Which rates?", "choices": ["Live", "Cached"] });
    let person = async {
        allow(&mac.agents, "Claude Code").await;
        let is_asking = |state: &AgentsState| {
            state
                .agents
                .iter()
                .any(|agent| matches!(agent.status, AgentStatus::Asking { .. }))
        };
        let state = see(&mac.agents, is_asking).await;
        let AgentStatus::Asking { question } = &state.agents[0].status else {
            unreachable!()
        };
        assert_eq!(question.choices.len(), 2);
        let text = Line::parse("Cached, for an hour").unwrap();
        mac.agents.answer(&Answer {
            question_id: question.id,
            text,
        });
    };

    let (answer, ()) = tokio::join!(done(&app, "ask_person", asks), person);
    assert_eq!(answer["answer"], "Cached, for an hour");

    done(
        &app,
        "report_status",
        json!({ "status": "finished", "summary": "Rates are cached." }),
    )
    .await;
    app.cancel().await.unwrap();
    // Who finished stays in sight for a person who was away.
    let state = see(&mac.agents, |state| {
        state.agents.iter().any(|agent| !agent.is_here)
    })
    .await;
    assert_eq!(state.agents[0].status, AgentStatus::Finished);
    mac.agents.dismiss(state.agents[0].id);
    assert!(mac.agents.look().await.agents.is_empty());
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
    assert_eq!(read["points"], Value::Null);
    assert_eq!(read["comments"][0]["by"], "Claude Code");
    let criterion =
        json!({ "ticket": "PAY-2", "criterion": read["criteria"][0]["id"], "is_done": true });
    done(&app, "tick_criterion", criterion).await;
    let read = done(&app, "read_ticket", json!({ "ticket": "PAY-2" })).await;
    assert_eq!(read["criteria"][0]["is_done"], true);
    let found = done(&app, "search", json!({ "words": "once a day" })).await;
    assert_eq!(found["found"][0]["ticket"], "PAY-2");
}

#[tokio::test]
async fn should_bring_its_skills_with_the_actions() {
    let mac = mac().await;
    let app = start(mac.folder.path(), "claude-code").await;

    let skills = app.list_skills(None).await.unwrap().skills;
    assert_eq!(skills.len(), 3);
    for listed in skills {
        let skill = app
            .get_skill(GetSkillRequestParams::new(&listed.uri))
            .await
            .unwrap()
            .skill;
        assert_eq!(skill, listed);
        let read = app
            .read_resource(ReadResourceRequestParams::new(&listed.uri))
            .await
            .unwrap();
        let read = serde_json::to_value(&read.contents[0]).unwrap();
        let SkillResources::Files(files) = &listed.resources else {
            panic!("the files of {} are not named", listed.uri)
        };
        assert_eq!(read["text"].as_str().unwrap().len() as u64, files[0].size);
    }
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
