//! A Mac with an open Strander, and an app that talks with it.

use rmcp::model::{CallToolRequestParams, ClientCapabilities, ClientConfig, Implementation};
use rmcp::service::{RoleClient, RunningService};
use rmcp::{ClientHandler, ServiceExt};
use serde_json::{Value, json};
use std::fs;
use std::path::Path;
use std::process::Command;
use std::time::Duration;
use strander_agents::{Agents, AgentsState, Helper, OpenNow};
use strander_core::code::github::GitHub;
use strander_core::foundation::values::{Id, Line, Text};
use strander_core::records::{AppName, Colour, FolderOnMac, PlaceToOpen, ProjectDetails, Records};
use strander_mcp::Server;
use tempfile::TempDir;

pub(crate) struct Mac {
    pub(crate) folder: TempDir,
    pub(crate) records: Records,
    pub(crate) agents: Agents,
    pub(crate) project: Id,
    pub(crate) workspace: Id,
}

pub(crate) struct App(pub(crate) &'static str);

impl ClientHandler for App {
    fn get_info(&self) -> ClientConfig {
        ClientConfig::new(
            ClientCapabilities::default(),
            Implementation::new(self.0, "1.0.0"),
        )
    }
}

pub(crate) type Running = RunningService<RoleClient, App>;

pub(crate) async fn mac() -> Mac {
    let (workspace, project) = (Id::new(), Id::new());
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    records
        .create_workspace(workspace, name, None)
        .await
        .unwrap();
    let details = ProjectDetails {
        name: Line::parse("Payments").unwrap(),
        description: Text::default(),
        instructions: Text::default(),
    };
    records
        .create_project(workspace, project, details, Colour::Blue, None)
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

pub(crate) fn agents(folder: &Path, records: &Records) -> Agents {
    let helper = Helper::new("strander-mcp".into(), None, "io.dwairi.strander");
    Agents::new(
        records.clone(),
        GitHub::with(folder.join("gh")),
        folder,
        helper,
    )
}

pub(crate) async fn start(folder: &Path, name: &'static str) -> Running {
    start_in(folder, name, None).await
}

/// An app that works in the folder `works_in`.
pub(crate) async fn start_in(
    folder: &Path,
    name: &'static str,
    works_in: Option<&Path>,
) -> Running {
    let (app, helper) = tokio::io::duplex(1 << 20);
    let server = Server::new(folder, works_in.map(Path::to_owned));
    tokio::spawn(async move { server.serve(helper).await.unwrap().waiting().await });
    App(name).serve(app).await.unwrap()
}

/// What an action says, and whether it was done.
pub(crate) async fn call(app: &Running, name: &'static str, takes: Value) -> (bool, String) {
    let (is_done, text, _) = call_with_instructions(app, name, takes).await;
    (is_done, text)
}

/// The same with the instructions of the person that came before it.
pub(crate) async fn call_with_instructions(
    app: &Running,
    name: &'static str,
    takes: Value,
) -> (bool, String, Option<String>) {
    let takes = takes.as_object().unwrap().clone();
    let result = app
        .call_tool(CallToolRequestParams::new(name).with_arguments(takes))
        .await
        .unwrap();
    let mut parts: Vec<_> = (result.content.iter())
        .map(|part| part.as_text().unwrap().text.clone())
        .collect();
    let text = parts.pop().unwrap();
    assert!(parts.len() <= 1, "{parts:?}");
    (result.is_error != Some(true), text, parts.pop())
}

pub(crate) async fn done(app: &Running, name: &'static str, takes: Value) -> Value {
    let (is_done, text) = call(app, name, takes).await;
    assert!(is_done, "{name}: {text}");
    serde_json::from_str(&text).unwrap()
}

/// The document, canvas, page, tour or scratch of this id.
pub(crate) async fn read_item(app: &Running, id: &Value) -> Value {
    let read = done(app, "read_items", json!({ "ids": [id] })).await;
    let item = read["items"][0].clone();
    assert!(item["revision"].is_number(), "{read}");
    item
}

/// Waits until the person sees what `is_there` looks for.
pub(crate) async fn see(agents: &Agents, is_there: impl Fn(&AgentsState) -> bool) -> AgentsState {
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

pub(crate) async fn allow(agents: &Agents, name: &str) {
    see(agents, |state| !state.waiting.is_empty()).await;
    agents
        .decide(AppName::parse(name).unwrap(), true)
        .await
        .unwrap();
}

/// Writes what the person asks of every AI in a project.
pub(crate) async fn instruct(mac: &Mac, project: Id, instructions: &str) {
    let all = mac.records.list_projects(mac.workspace).await.unwrap();
    let mut now = all.into_iter().find(|one| one.id == project).unwrap();
    now.details.instructions = Text::parse(instructions).unwrap();
    (mac.records)
        .change_project(
            mac.workspace,
            project,
            now.revision,
            now.details,
            now.colour,
        )
        .await
        .unwrap();
}

/// Opens a project to AI, or what is in no project of a workspace, or closes it.
pub(crate) async fn open_to_ai(mac: &Mac, workspace: Id, project: Option<Id>, is_open: bool) {
    let place = PlaceToOpen {
        workspace_id: workspace,
        project_id: project,
    };
    (mac.agents.open_to_ai(vec![place], is_open).await).unwrap();
}

/// Personal, which every person has.
pub(crate) async fn personal(mac: &Mac) -> Id {
    mac.records.list_workspaces().await.unwrap()[0].id
}

pub(crate) async fn link_code(mac: &Mac, project: Id, folder: &Path) {
    link_code_in(mac, mac.workspace, project, folder).await;
}

pub(crate) async fn link_code_in(mac: &Mac, workspace: Id, project: Id, folder: &Path) {
    fs::create_dir_all(folder).unwrap();
    let own = mac.folder.path().join("nothing");
    let folder = FolderOnMac::choose(folder, "/nowhere".as_ref(), &[&own]).unwrap();
    let linked = (mac.records).link_codebase(workspace, project, Id::new(), folder);
    linked.await.unwrap();
}

/// What an app that starts in `folder` is told, before it asks for anything.
pub(crate) async fn told_in(mac: &Mac, folder: &Path) -> String {
    let app = start_in(mac.folder.path(), "claude-code", Some(folder)).await;
    app.peer_info().unwrap().instructions.clone().unwrap()
}

/// What the person sees of a workspace, to compare.
pub(crate) async fn everything_in(mac: &Mac, workspace: Id) -> Value {
    let records = &mac.records;
    json!([
        records.list_projects(workspace).await.unwrap(),
        records
            .list_recent_items(workspace, None, 100)
            .await
            .unwrap(),
        records.list_reminders(workspace).await.unwrap(),
        records.list_activity(workspace, None, 100).await.unwrap(),
    ])
}

pub(crate) fn open_now(mac: &Mac, pull_request: Value) -> OpenNow {
    serde_json::from_value(
        json!({ "workspaceId": mac.workspace, "projectId": mac.project, "recordId": null,
        "codebaseId": null, "file": null, "pullRequest": pull_request }),
    )
    .unwrap()
}

/// Puts a program at `path`. Another process writes it there: were it this one, a program that another test starts at the same
/// moment could hold the file open for writing, and Linux starts no such file ("Text file busy").
pub(crate) fn put_program(path: &Path, script: &str) {
    let draft = tempfile::NamedTempFile::new().unwrap();
    fs::write(draft.path(), script).unwrap();
    let mut install = Command::new("install");
    install.args(["-m", "755"]).args([draft.path(), path]);
    assert!(install.status().unwrap().success());
}
