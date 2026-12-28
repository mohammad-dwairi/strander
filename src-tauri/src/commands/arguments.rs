//! The arguments of a command.
//!
//! A command takes its arguments as one structure that refuses unknown fields, wrapped in [`Checked`]. The values in it
//! come from `strander_core::foundation::values` or refuse what is out of their limit in another way while the structure is read, so a
//! command never runs on arguments it would refuse.

use serde::de::Deserialize;
use tauri::Runtime;
use tauri::ipc::{CommandArg, CommandItem, InvokeBody, InvokeError};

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
#[derive(Debug, serde::Deserialize)]
#[serde(deny_unknown_fields)]
pub struct NoArguments {}
