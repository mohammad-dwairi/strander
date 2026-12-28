//! The apps on this Mac in which a person goes on with a file of a codebase.

use serde::Deserialize;
use strander_core::code::Way;
use strander_core::records::Records;
use strander_core::values::Line;
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::code::CodebaseOfProject;
use crate::commands::error::CommandError;
use crate::system::open::{Apps, InstalledApp};

/// A file of a codebase, where the person is in it, and the app to go on in.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeFileForApp {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
    /// The number of the line, from 1.
    line: u32,
    /// The identifier of the app.
    #[ts(type = "string")]
    app: Line<200>,
}

/// The apps in which a file of a codebase can be opened.
#[tauri::command]
pub async fn list_apps(
    apps: State<'_, Apps>,
    args: Checked<NoArguments>,
) -> Result<Vec<InstalledApp>, CommandError> {
    let Checked(NoArguments {}) = args;
    apps.list().await.map_err(CommandError::internal)
}

/// Opens a file of a codebase in one of these apps.
#[tauri::command]
pub async fn open_code_file(
    records: State<'_, Records>,
    apps: State<'_, Apps>,
    args: Checked<CodeFileForApp>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    let file = code.place_of(args.path).await?;
    match apps.open(args.app.as_str(), file, args.line).await {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::user(
            "code.no-app",
            "The app did not open the file.",
        )),
        Err(error) => Err(CommandError::internal(error)),
    }
}
