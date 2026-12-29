//! The windows beside each other: another one to open, and what the page of each is told of the others.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line};
use tauri::{AppHandle, Runtime, State, WebviewWindow};
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::error::CommandError;
use crate::window::{self, Start, WindowNews, Windows};

/// Where another window begins. Its page looks each of these up, and passes by what is not there.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct WindowStart {
    #[ts(type = "string")]
    workspace_id: Id,
    /// Nothing for what is in no project.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    /// The tab that it opens, by the id that the page gives it, or nothing for the home page.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    tab_id: Option<Line<5_000>>,
    /// The codebase that it shows the files of.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    codebase_id: Option<Id>,
}

/// Whom a window is for.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct WindowOf {
    /// The workspace that it is for alone, or nothing for one that leads to Home.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    workspace_id: Option<Id>,
}

/// Which window the person wants to go to.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct WindowSought {
    /// The workspace that it is for alone, or nothing for one that leads to Home.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    workspace_id: Option<Id>,
    /// What it shows of Home, or nothing for its page.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    item_id: Option<Id>,
}

/// The version of the news that the page has.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewsSince {
    version: u32,
}

/// Opens another window beside this one, because the person asked for it.
#[tauri::command]
pub async fn open_window<R: Runtime>(
    window: WebviewWindow<R>,
    args: Checked<WindowStart>,
) -> Result<(), CommandError> {
    let Checked(start) = args;
    let start = Start {
        workspace: start.workspace_id,
        project: start.project_id,
        tab: start.tab_id.as_ref().map(Line::as_str),
        codebase: start.codebase_id,
    };
    window::create_beside(&window, &start).map_err(CommandError::internal)?;
    Ok(())
}

/// Keeps whom this window is for, which its page knows, so that the others can lead to it.
#[tauri::command]
pub async fn note_window<R: Runtime>(
    window: WebviewWindow<R>,
    windows: State<'_, Windows>,
    args: Checked<WindowOf>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    windows.note(window.label(), args.workspace_id);
    Ok(())
}

/// Brings the window of a workspace to the front, or one that leads to Home. Tells whether there is one.
#[tauri::command]
pub async fn find_window<R: Runtime>(
    app: AppHandle<R>,
    args: Checked<WindowSought>,
) -> Result<bool, CommandError> {
    let Checked(sought) = args;
    Ok(window::go_to(&app, sought.workspace_id, sought.item_id))
}

/// Waits until something is not as in the version that the page has, for half a minute at most, and gives all of it.
#[tauri::command]
pub async fn watch_window<R: Runtime>(
    window: WebviewWindow<R>,
    windows: State<'_, Windows>,
    args: Checked<NewsSince>,
) -> Result<WindowNews, CommandError> {
    let Checked(args) = args;
    Ok(windows.watch(window.label(), args.version).await)
}

/// Tells the other windows that this one changed something in the records.
#[tauri::command]
pub async fn tell_windows<R: Runtime>(
    window: WebviewWindow<R>,
    windows: State<'_, Windows>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    windows.changed(window.label());
    Ok(())
}

/// Ends this window, once its page saved what was typed and the person agreed. The last one is closed as by its button.
#[tauri::command]
pub async fn end_window<R: Runtime>(
    window: WebviewWindow<R>,
    windows: State<'_, Windows>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    let ended = if windows.leave(window.label()) {
        window.destroy()
    } else {
        window.close()
    };
    ended.map_err(CommandError::internal)
}
