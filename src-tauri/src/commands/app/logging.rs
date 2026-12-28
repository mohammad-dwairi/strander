//! Lines the page writes to the log.

use std::time::Instant;

use log::Level;
use serde::Deserialize;
use strander_core::foundation::logging::{Admission, PAGE, PageLimit};
use tauri::{State, async_runtime};
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// The longest line the page may write, in UTF-16 code units, as JavaScript counts a string's length.
const LINE_LENGTH: usize = 2_000;

/// A line the page writes.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct PageLine {
    // `log::Level` has no TypeScript type of its own. Its serde support reads the names in any case.
    #[ts(type = r#""error" | "warn" | "info" | "debug" | "trace""#)]
    level: Level,
    message: String,
}

/// Writes one line from the page to the log. Past the page's lines a minute, the line is dropped, and the log says
/// once that lines are being dropped.
#[tauri::command]
pub async fn write_log(
    limit: State<'_, PageLimit>,
    args: Checked<PageLine>,
) -> Result<(), CommandError> {
    let Checked(line) = args;
    if line.message.encode_utf16().count() > LINE_LENGTH {
        return Err(CommandError::input("the line is too long"));
    }
    let admission = limit.admit(Instant::now());
    if admission == Admission::Drop {
        return Ok(());
    }
    async_runtime::spawn_blocking(move || {
        if admission == Admission::Write {
            log::log!(target: PAGE, line.level, "{}", line.message);
        } else {
            log::warn!(
                target: PAGE,
                "The page wrote too many lines this minute, so its lines are dropped until the rate falls"
            );
        }
    })
    .await
    .map_err(CommandError::internal)
}
