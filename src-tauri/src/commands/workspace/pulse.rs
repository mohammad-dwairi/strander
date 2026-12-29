//! How the work in a workspace goes, in numbers.

use serde::Deserialize;
use strander_core::foundation::values::{Day, Id, List};
use strander_core::records::{MOST_DAYS, Pulse, Records};
use tauri::State;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;

/// When a day began for the person.
#[derive(Debug, Clone, Deserialize)]
struct Midnight(#[serde(with = "time::serde::rfc3339")] OffsetDateTime);

/// The workspace, and the days that are counted, as the clock of the person has them.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PulseOf {
    #[ts(type = "string")]
    workspace_id: Id,
    /// When each of them began, the first one first. A day goes on until the next one, and the last one until now.
    #[ts(type = "string[]")]
    days: List<Midnight, MOST_DAYS>,
    #[ts(type = "string")]
    today: Day,
}

/// What was done on each day, how far the projects are, the sprints that run and what is late.
#[tauri::command]
pub async fn read_pulse(
    records: State<'_, Records>,
    args: Checked<PulseOf>,
) -> Result<Pulse, CommandError> {
    let Checked(args) = args;
    let days = Vec::from(args.days).into_iter().map(|Midnight(at)| at);
    Ok(records
        .read_pulse(args.workspace_id, days.collect(), args.today)
        .await?)
}
