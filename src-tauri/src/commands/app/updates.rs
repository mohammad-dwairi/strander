//! A newer version of Strander, which the person installs and starts by a press each.

use serde::Deserialize;
use strander_core::foundation::values::Line;
use tauri::{AppHandle, Runtime, State};
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::error::CommandError;
use crate::updates::{UpdateState, Updates};

/// The version that the person read about.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct VersionToInstall {
    #[ts(type = "string")]
    version: Line<100>,
}

/// Looks for a newer version on GitHub, or says how far one is that is being installed.
#[tauri::command]
pub async fn check_update(
    updates: State<'_, Updates>,
    args: Checked<NoArguments>,
) -> Result<UpdateState, CommandError> {
    let Checked(NoArguments {}) = args;
    Ok(updates.check().await?)
}

/// Says what is known of a newer version, without a look for one.
#[tauri::command]
pub async fn read_update(
    updates: State<'_, Updates>,
    args: Checked<NoArguments>,
) -> Result<UpdateState, CommandError> {
    let Checked(NoArguments {}) = args;
    Ok(updates.state())
}

/// Downloads that version and puts it in the place of this one.
#[tauri::command]
pub async fn install_update(
    updates: State<'_, Updates>,
    args: Checked<VersionToInstall>,
) -> Result<UpdateState, CommandError> {
    let Checked(args) = args;
    Ok(updates.install(args.version.as_str()).await?)
}

/// Ends Strander and starts the version that was installed. The page asked the person about what ends with it.
#[tauri::command]
pub async fn restart_app<R: Runtime>(
    app: AppHandle<R>,
    updates: State<'_, Updates>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    updates.ensure_installed()?;
    app.request_restart();
    Ok(())
}
