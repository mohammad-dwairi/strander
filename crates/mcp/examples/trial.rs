//! What the trial of fewer tools is run with: a Strander without a window in a folder of its own, and an app that asks it for
//! one thing at a time by the real helper, protocol and socket.
//!
//! - `trial open FOLDER` is the Strander. It allows every app, and answers each question to the person.
//! - `trial list FOLDER each|three` writes what an app gets at its start: the instructions, and the tools as JSON.
//! - `trial call FOLDER each|three APP TOOL` calls a tool with the JSON of its standard input.

use std::error::Error;
use std::io::Read;
use std::path::Path;
use std::{env, fs, process};

use rmcp::model::{CallToolRequestParams, ClientCapabilities, ClientConfig, Implementation};
use rmcp::service::{RoleClient, RunningService};
use rmcp::{ClientHandler, ServiceExt};
use serde_json::{Map, Value};
use strander_agents::{AgentStatus, Agents, Answer, Helper};
use strander_core::code::github::GitHub;
use strander_core::foundation::values::{Id, Line, Text};
use strander_core::records::{AppName, Colour, FolderOnMac, ProjectDetails, Records};
use strander_mcp::{Offer, Server};

type Outcome<T> = Result<T, Box<dyn Error>>;

struct App(String);

impl ClientHandler for App {
    fn get_info(&self) -> ClientConfig {
        let app = Implementation::new(&self.0, "1.0.0");
        ClientConfig::new(ClientCapabilities::default(), app)
    }
}

// It is no part of the app, which reads no launch arguments.
#[expect(clippy::disallowed_methods)]
#[tokio::main]
async fn main() -> Outcome<()> {
    let given: Vec<_> = env::args().skip(1).collect();
    let given: Vec<_> = given.iter().map(String::as_str).collect();
    match given.as_slice() {
        ["open", folder] => open(Path::new(folder)).await,
        ["list", folder, offer] => {
            let app = start(Path::new(folder), offer, "claude-code").await?;
            let told = app.peer_info().and_then(|info| info.instructions.clone());
            println!("{}", told.unwrap_or_default());
            println!("\n=====");
            for tool in app.list_all_tools().await? {
                println!("{}", serde_json::to_string(&tool)?);
            }
            Ok(())
        }
        ["call", folder, offer, app, tool] => {
            let mut text = String::new();
            std::io::stdin().read_to_string(&mut text)?;
            let fields: Map<String, Value> = match serde_json::from_str(&text) {
                Ok(fields) => fields,
                Err(why) => {
                    println!("NOT JSON: {why}");
                    process::exit(3);
                }
            };
            let app = start(Path::new(folder), offer, app).await?;
            let call = CallToolRequestParams::new((*tool).to_owned()).with_arguments(fields);
            let result = match app.call_tool(call).await {
                Ok(result) => result,
                Err(why) => {
                    println!("{why}");
                    process::exit(2);
                }
            };
            for part in &result.content {
                println!("{}", part.as_text().map_or("", |text| &text.text));
            }
            process::exit(i32::from(result.is_error == Some(true)) * 2);
        }
        _ => Err("open FOLDER, list FOLDER OFFER or call FOLDER OFFER APP TOOL".into()),
    }
}

async fn start(folder: &Path, offer: &str, app: &str) -> Outcome<RunningService<RoleClient, App>> {
    let offer = if offer == "three" {
        Offer::Three
    } else {
        Offer::Each
    };
    let (here, there) = tokio::io::duplex(1 << 20);
    let server = Server::new(folder, Some(folder.join("code/shop"))).offering(offer);
    tokio::spawn(async move {
        if let Ok(service) = server.serve(there).await {
            service.waiting().await.ok();
        }
    });
    Ok(App(app.to_owned()).serve(here).await?)
}

async fn open(folder: &Path) -> Outcome<()> {
    let code = folder.join("code/shop");
    fs::create_dir_all(&code)?;
    let records = Records::new(folder);
    let workspace = Id::new();
    let name = Line::parse("Acme")?;
    records.create_workspace(workspace, name, None).await?;
    for (name, colour) in [("Garden", Colour::Blue), ("Payments", Colour::Blue)] {
        let project = Id::new();
        let details = ProjectDetails {
            name: Line::parse(name)?,
            description: Text::default(),
        };
        records
            .create_project(workspace, project, details, colour)
            .await?;
        if name == "Payments" {
            let own = folder.join("nothing");
            let code = FolderOnMac::choose(&code, "/nowhere".as_ref(), &[&own])?;
            records
                .link_codebase(workspace, project, Id::new(), code)
                .await?;
        }
    }
    let helper = Helper::new("strander-mcp".into(), None, "io.dwairi.strander");
    let github = GitHub::with(folder.join("gh"));
    let agents = Agents::new(records, github, folder, helper);
    let mut state = agents.turn(true).await?;
    loop {
        for app in &state.waiting {
            let name = app.name.as_str();
            agents.decide(AppName::parse(name)?, true, true).await?;
        }
        for agent in &state.agents {
            if let AgentStatus::Asking { question } = &agent.status {
                agents.answer(&Answer {
                    question_id: question.id,
                    text: Line::parse("Do what you think is best.")?,
                });
            }
        }
        state = agents.watch(state.version).await;
    }
}
