//! AI access: what the page shows of the apps that use Strander, and what the person says about them. All of it is done by
//! `strander_agents`.

use serde::Deserialize;
use strander_agents::{Agents, AgentsState, Answer, OpenNow};
use strander_core::foundation::values::Id;
use strander_core::records::AppName;
use tauri::{Runtime, State, WebviewWindow};
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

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
    /// Whether it can use Personal too.
    uses_personal: bool,
}

/// Whether an app that is allowed can use Personal.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AgentInPersonal {
    #[ts(type = "string")]
    app: AppName,
    uses_personal: bool,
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
    let decided = agents.decide(args.app, args.is_allowed, args.uses_personal);
    Ok(decided.await?)
}

/// Lets an app that is allowed use Personal, or keeps it from that.
#[tauri::command]
pub async fn allow_personal(
    agents: State<'_, Agents>,
    args: Checked<AgentInPersonal>,
) -> Result<AgentsState, CommandError> {
    let Checked(args) = args;
    Ok(agents.allow_personal(&args.app, args.uses_personal).await?)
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

/// Says what the person has open in this window, for the apps that ask.
#[tauri::command]
pub async fn note_open<R: Runtime>(
    window: WebviewWindow<R>,
    agents: State<'_, Agents>,
    args: Checked<OpenNow>,
) -> Result<(), CommandError> {
    let Checked(open) = args;
    agents.note_open(window.label(), open);
    Ok(())
}
