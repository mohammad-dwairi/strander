//! AI access: what the page shows of the apps that use Strander, and what the person says about them. All of it is done by
//! `strander_agents`.

use serde::Deserialize;
use strander_agents::{Agents, AgentsState, Answer, Extension, OpenNow};
use strander_core::foundation::values::Id;
use strander_core::records::{AiAccess, AppName, PlaceToOpen, Records};
use tauri::{Runtime, State, WebviewWindow};
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::error::{CommandError, taken};
use crate::system::dialogs::Files;
use crate::system::open::FileOpener;
use crate::window::Windows;

/// What an app shows of Strander in its list of extensions.
const ICON: &[u8] = include_bytes!("../../../icons/icon.png");

/// The version of the state that the page has.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct AgentsSince {
    version: u32,
}

#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AgentAccess {
    is_on: bool,
}

/// What the person says about an app that waits for it.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AgentDecision {
    #[ts(type = "string")]
    app: AppName,
    is_allowed: bool,
}

/// Places to open to AI apps, or to close.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PlacesForAi {
    places: Vec<PlaceToOpen>,
    is_open: bool,
}

/// Whether the projects that are created later are open to AI apps.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewProjectsForAi {
    is_open: bool,
}

/// An app that the person allowed once.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct AgentApp {
    #[ts(type = "string")]
    app: AppName,
}

#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct AgentRef {
    #[ts(type = "string")]
    id: Id,
}

/// Waits until something is not as in the version that the page has, for half a minute at most, and gives all of it.
#[tauri::command]
pub async fn watch_agents(
    agents: State<'_, Agents>,
    args: Checked<AgentsSince>,
) -> Result<AgentsState, CommandError> {
    let Checked(args) = args;
    Ok(agents.watch(args.version).await)
}

/// Lets apps connect, or ends every connection.
#[tauri::command]
pub async fn turn_agent_access(
    agents: State<'_, Agents>,
    args: Checked<AgentAccess>,
) -> Result<AgentsState, CommandError> {
    let Checked(args) = args;
    Ok(agents.turn(args.is_on).await?)
}

/// Allows an app that asks to use Strander, or refuses it.
#[tauri::command]
pub async fn decide_agent(
    agents: State<'_, Agents>,
    args: Checked<AgentDecision>,
) -> Result<AgentsState, CommandError> {
    let Checked(args) = args;
    Ok(agents.decide(args.app, args.is_allowed).await?)
}

/// What is open to AI apps, and what is not.
#[tauri::command]
pub async fn read_ai_access(
    records: State<'_, Records>,
    args: Checked<NoArguments>,
) -> Result<AiAccess, CommandError> {
    let Checked(NoArguments {}) = args;
    Ok(records.read_ai_access().await?)
}

/// Opens places to AI apps, or closes them.
#[tauri::command]
pub async fn open_to_ai(
    agents: State<'_, Agents>,
    args: Checked<PlacesForAi>,
) -> Result<AiAccess, CommandError> {
    let Checked(args) = args;
    Ok(agents.open_to_ai(args.places, args.is_open).await?)
}

/// Says whether the projects that are created later are open.
#[tauri::command]
pub async fn open_new_to_ai(
    records: State<'_, Records>,
    args: Checked<NewProjectsForAi>,
) -> Result<AiAccess, CommandError> {
    let Checked(args) = args;
    Ok(records.open_new_to_ai(args.is_open).await?)
}

/// Takes back that an app is allowed.
#[tauri::command]
pub async fn forget_agent(
    agents: State<'_, Agents>,
    args: Checked<AgentApp>,
) -> Result<AgentsState, CommandError> {
    let Checked(args) = args;
    Ok(agents.forget(&args.app).await?)
}

/// Answers the question of an agent.
#[tauri::command]
pub async fn answer_agent(
    agents: State<'_, Agents>,
    args: Checked<Answer>,
) -> Result<(), CommandError> {
    let Checked(answer) = args;
    agents.answer(&answer);
    Ok(())
}

/// Takes an agent out of sight.
#[tauri::command]
pub async fn dismiss_agent(
    agents: State<'_, Agents>,
    args: Checked<AgentRef>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    agents.dismiss(args.id);
    Ok(())
}

/// Gives the extension that adds Strander to the app that the person has for such files, which asks them before it installs one.
#[tauri::command]
pub async fn open_extension(
    agents: State<'_, Agents>,
    app: State<'_, FileOpener>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    let file = agents
        .lend_extension(ICON)
        .map_err(CommandError::internal)?;
    taken(
        app.open(file).await,
        "agents.no-app",
        "No app opened the extension.",
    )
}

/// Lets the person choose where that extension goes, and says whether they did.
#[tauri::command]
pub async fn save_extension(
    records: State<'_, Records>,
    agents: State<'_, Agents>,
    files: State<'_, Files>,
    args: Checked<NoArguments>,
) -> Result<bool, CommandError> {
    let Checked(NoArguments {}) = args;
    let Extension { file_name, bytes } = agents.extension(ICON).map_err(CommandError::internal)?;
    let Some(to) = files.choose_place(file_name).await else {
        return Ok(false);
    };
    records.save_file(bytes, to).await?;
    Ok(true)
}

/// Says what the person has open in this window, for the apps that ask.
#[tauri::command]
pub async fn note_open<R: Runtime>(
    window: WebviewWindow<R>,
    agents: State<'_, Agents>,
    windows: State<'_, Windows>,
    args: Checked<OpenNow>,
) -> Result<(), CommandError> {
    let Checked(open) = args;
    agents.note_open(window.label(), open);
    // What a page says at its end can come after its window is gone, and would stay for good.
    if !windows.has(window.label()) {
        agents.forget_window(window.label());
    }
    Ok(())
}
