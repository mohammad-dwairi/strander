//! The terminals at the bottom of the window. A command names a terminal by its id alone: which program starts, and where,
//! is for the core.

use std::sync::Arc;

use serde::Deserialize;
use strander_core::terminals::{Cells, Size, Terminals};
use strander_core::values::Id;
use tauri::State;
use tauri::ipc::Response;
use ts_rs::TS;

use super::arguments::Checked;
use super::error::CommandError;

/// The longest text that is typed at once, in bytes. The page sends a longer one in parts.
const TYPED: usize = 64 * 1024;

/// A terminal, and how many columns and rows it has. The page makes the id of a new one.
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

impl TerminalSize {
    fn size(&self) -> Size {
        Size {
            columns: self.columns,
            rows: self.rows,
        }
    }
}

/// Starts the person's shell on a new terminal, or leaves the one that has the id already.
#[tauri::command]
pub async fn open_terminal(
    terminals: State<'_, Arc<Terminals>>,
    args: Checked<TerminalSize>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(terminals.open(args.id, args.size()).await?)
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
    Ok(terminals.resize(args.id, args.size()).await?)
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
