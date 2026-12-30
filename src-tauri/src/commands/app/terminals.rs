//! The terminals at the bottom of each window. A command names a terminal by its id alone. Which program starts is for the
//! core, and so is the folder: a command can only name a codebase that the person linked, or an app that the person adds Strander to.

use std::sync::Arc;

use serde::{Deserialize, Serialize};
use strander_agents::{Agents, KnownApp};
use strander_core::foundation::values::Id;
use strander_core::records::Records;
use strander_core::terminals::{Cells, Size, Terminals};
use tauri::ipc::Response;
use tauri::{AppHandle, Manager, Runtime, State, WebviewWindow};
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::code::CodebaseOfProject;
use crate::commands::error::CommandError;
use crate::window;

/// The longest text that is typed at once, in bytes. The page sends a longer one in parts.
const TYPED: usize = 64 * 1024;

/// A terminal to open. The page makes the id.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NewTerminal {
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "number")]
    columns: Cells,
    #[ts(type = "number")]
    rows: Cells,
    start: TerminalStart,
}

/// Where a terminal starts.
#[derive(Debug, Deserialize, TS)]
#[serde(tag = "in", rename_all = "kebab-case", deny_unknown_fields)]
#[ts(export)]
pub enum TerminalStart {
    /// The person's home folder.
    Home {},
    /// The folder of a codebase.
    Codebase { codebase: CodebaseOfProject },
    /// The person's home folder, where it adds Strander to an app at once. The page says which app, and the core knows the command.
    Adding { app: KnownApp },
}

/// A terminal, and how many columns and rows it has.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct TerminalSize {
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "number")]
    columns: Cells,
    #[ts(type = "number")]
    rows: Cells,
}

/// A terminal that is open.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct OpenTerminal {
    #[ts(type = "string")]
    id: Id,
}

/// What a person typed into a terminal.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct TerminalInput {
    #[ts(type = "string")]
    id: Id,
    text: String,
}

/// A program that runs in a terminal of any window.
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct RunningProgram {
    /// The terminal.
    #[ts(type = "string")]
    id: Id,
    /// What the program is called, or null when the system does not tell.
    program: Option<String>,
    /// The name of the codebase's folder that the terminal started in, or null for the person's home folder.
    folder: Option<String>,
    /// What the title of the other window is that has the terminal, or null when it is in this one.
    window: Option<String>,
}

/// Starts the person's shell on a new terminal, or leaves the one that has the id already.
#[tauri::command]
pub async fn open_terminal<R: Runtime>(
    window: WebviewWindow<R>,
    terminals: State<'_, Arc<Terminals>>,
    records: State<'_, Records>,
    agents: State<'_, Agents>,
    args: Checked<NewTerminal>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let (folder, line) = match args.start {
        TerminalStart::Home {} => (None, None),
        TerminalStart::Codebase { codebase } => {
            let folder = codebase.find(&records).await?.folder;
            (Some(folder.as_path().to_owned()), None)
        }
        TerminalStart::Adding { app } => (None, Some(agents.command_for(app))),
    };
    let size = Size {
        columns: args.columns,
        rows: args.rows,
    };
    Ok(terminals
        .open(args.id, window.label(), size, folder, line)
        .await?)
}

/// The bytes that the terminal wrote since the last call, once there are some. None mean that its shell has ended.
#[tauri::command]
pub async fn read_terminal(
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<OpenTerminal>,
) -> Result<Response, CommandError> {
    let Checked(args) = args;
    Ok(Response::new(terminals.read(args.id).await?))
}

/// Types into a terminal.
#[tauri::command]
pub async fn write_terminal(
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<TerminalInput>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    if args.text.len() > TYPED {
        return Err(CommandError::input("the text is too long"));
    }
    Ok(terminals.write(args.id, args.text).await?)
}

/// Tells a terminal's programs how much text fits.
#[tauri::command]
pub async fn resize_terminal(
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<TerminalSize>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let size = Size {
        columns: args.columns,
        rows: args.rows,
    };
    Ok(terminals.resize(args.id, size).await?)
}

/// The programs that run in the terminals of every window, that of the oldest terminal first.
#[tauri::command]
pub async fn list_running_programs<R: Runtime>(
    window: WebviewWindow<R>,
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<NoArguments>,
) -> Result<Vec<RunningProgram>, CommandError> {
    let Checked(NoArguments {}) = args;
    let title_of = |label: &str| {
        let other = window.get_webview_window(label);
        other
            .and_then(|other| other.title().ok())
            .unwrap_or_default()
    };
    let running = terminals.running().into_iter();
    Ok(running
        .map(|one| RunningProgram {
            id: one.id,
            program: one.program,
            folder: one.folder,
            window: (one.window != window.label()).then(|| title_of(&one.window)),
        })
        .collect())
}

/// Brings the window of a terminal to the front, and has its page show the terminal. Tells whether it is still open.
#[tauri::command]
pub async fn go_to_terminal<R: Runtime>(
    app: AppHandle<R>,
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<OpenTerminal>,
) -> Result<bool, CommandError> {
    let Checked(args) = args;
    let label = terminals.window_of(args.id);
    Ok(label.is_some_and(|label| window::go_to_terminal(&app, &label, args.id)))
}

/// Ends a terminal with everything that runs in it.
#[tauri::command]
pub async fn close_terminal(
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<OpenTerminal>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    terminals.close(args.id);
    Ok(())
}
