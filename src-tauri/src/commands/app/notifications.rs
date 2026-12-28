//! What the person wants to be notified of on this Mac.

use strander_core::notifications::NoticeChoices;
use tauri::{AppHandle, Runtime, State};

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::error::CommandError;
use crate::notifications::{self, Notifications, NotificationsState};

/// What the person chose, and whether the system lets Strander notify them.
#[tauri::command]
pub async fn read_notifications(
    notifications: State<'_, Notifications>,
    args: Checked<NoArguments>,
) -> Result<NotificationsState, CommandError> {
    let Checked(NoArguments {}) = args;
    Ok(notifications.state().await)
}

/// Takes what the person wants to be notified of. The system asks them once whether Strander may.
#[tauri::command]
pub async fn choose_notifications<R: Runtime>(
    app: AppHandle<R>,
    notifications: State<'_, Notifications>,
    args: Checked<NoticeChoices>,
) -> Result<NotificationsState, CommandError> {
    let Checked(choices) = args;
    (notifications.choose(choices).await).map_err(CommandError::internal)?;
    notifications::ask_when_new(&app, |wants| wants.reminders || wants.agents);
    Ok(notifications.state().await)
}
