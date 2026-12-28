//! What is found in a codebase, by the name of a file or by a text in one.

use serde::Deserialize;
use strander_core::code::files::{FoundFiles, FoundLines, Sought};
use strander_core::records::Records;
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::code::CodebaseOfProject;
use crate::commands::error::CommandError;

/// What to look for in a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeSearch {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    sought: Sought,
}

/// The files of a codebase whose names fit.
#[tauri::command]
pub async fn find_code_files(
    records: State<'_, Records>,
    args: Checked<CodeSearch>,
) -> Result<FoundFiles, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.find_files(args.sought).await?)
}

/// The lines of the files of a codebase that have a text in them.
#[tauri::command]
pub async fn find_code_lines(
    records: State<'_, Records>,
    args: Checked<CodeSearch>,
) -> Result<FoundLines, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.find_lines(args.sought).await?)
}
