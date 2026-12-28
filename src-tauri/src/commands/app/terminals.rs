//! The terminals at the bottom of each window. A command names a terminal by its id alone. Which program starts is for the
//! core, and so is the folder: a command can only name a codebase that the person linked.

use std::sync::Arc;

use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::Records;
use strander_core::terminals::{Cells, Size, Terminals};
use tauri::ipc::Response;
use tauri::{Runtime, State, WebviewWindow};
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::code::CodebaseOfProject;
use crate::commands::error::CommandError;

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
    /// The codebase whose folder it starts in, or null for the person's home folder.
    #[serde(deserialize_with = "Option::deserialize")]
    codebase: Option<CodebaseOfProject>,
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

/// Starts the person's shell on a new terminal, or leaves the one that has the id already.
#[tauri::command]
pub async fn open_terminal<R: Runtime>(
    window: WebviewWindow<R>,
    terminals: State<'_, Arc<Terminals>>,
    records: State<'_, Records>,
    args: Checked<NewTerminal>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let folder = match args.codebase {
        Some(codebase) => {
            let folder = codebase.find(&records).await?.folder;
            Some(folder.as_path().to_owned())
        }
        None => None,
    };
    let size = Size {
        columns: args.columns,
        rows: args.rows,
    };
    Ok(terminals
        .open(args.id, window.label(), size, folder)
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

/// Whether a program runs in a terminal, which would end with it.
#[tauri::command]
pub async fn is_terminal_busy(
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<OpenTerminal>,
) -> Result<bool, CommandError> {
    let Checked(args) = args;
    Ok(terminals.is_busy(args.id).await?)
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
