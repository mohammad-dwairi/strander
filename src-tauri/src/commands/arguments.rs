//! The arguments of a command.
//!
//! A command takes its arguments as one structure that refuses unknown fields, wrapped in [`Checked`]. The values in it
//! come from `strander_core::foundation::values` or refuse what is out of their limit in another way while the structure is read, so a
//! command never runs on arguments it would refuse.

use serde::Deserialize;
use strander_core::foundation::values::Id;
use tauri::Runtime;
use tauri::ipc::{CommandArg, CommandItem, InvokeBody, InvokeError};
use ts_rs::TS;

use super::error::CommandError;

/// A command's arguments, read with the page's mistakes refused as an input error.
///
/// Tauri reads any `Deserialize` argument by itself, but rejects a bad one with a plain string. This reads it the same
/// way and rejects it as a [`CommandError`], so the page gets every error in one shape. It also refuses arguments that
/// are not a JSON object: serde reads a structure from a list of its fields in order, which would bypass the refusal
/// of unknown fields.
#[derive(Debug)]
pub struct Checked<T>(pub T);

impl<'de, T: Deserialize<'de>, R: Runtime> CommandArg<'de, R> for Checked<T> {
    fn from_command(command: CommandItem<'de, R>) -> Result<Self, InvokeError> {
        if let InvokeBody::Json(body) = command.message.payload()
            && body.get(command.key).is_some_and(|args| !args.is_object())
        {
            return Err(CommandError::input(format!("`{}` is not an object", command.key)).into());
        }
        T::deserialize(command)
            .map(Checked)
            .map_err(|error| CommandError::input(error).into())
    }
}

/// The arguments of a command that needs none.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct NoArguments {}

/// The place that a command is about: a project, or the workspace itself when `projectId` is null. The field is never left
/// out, here and in every other structure with it, so that a project that was forgotten is not taken for the workspace.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OnePlace {
    #[ts(type = "string")]
    pub workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
}

/// The workspace that a command is about.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneWorkspace {
    #[ts(type = "string")]
    pub workspace_id: Id,
}

/// The project that a command is about.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneProject {
    #[ts(type = "string")]
    pub workspace_id: Id,
    #[ts(type = "string")]
    pub project_id: Id,
}
