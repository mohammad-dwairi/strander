//! What a press on a notification does.

use std::time::Duration;

use strander_core::foundation::values::Id;
use strander_core::notifications;
use strander_core::records::{RecordError, Records};
use tauri::{AppHandle, Manager, Runtime};
use time::OffsetDateTime;

use super::Notifications;
use super::center::{DONE, LATER};
use super::sources::reminders::{REMINDER, REMINDERS, all_of_person};
use crate::window::{self, Shown, Windows};

/// How long "In 1 hour" puts a reminder off.
pub(super) const HOUR: Duration = Duration::from_secs(3600);

/// The person pressed a notification, or one of its buttons when `button` names it. Anything else that they do with one, such as to
/// close it, is not told.
pub fn pressed<R: Runtime>(app: &AppHandle<R>, id: &str, button: Option<&str>) {
    let reminder = id.strip_prefix(REMINDER).and_then(Id::parse);
    match (reminder, button) {
        (Some(id), Some(button @ (DONE | LATER))) => {
            let (app, is_done) = (app.clone(), button == DONE);
            tauri::async_runtime::spawn(async move {
                if let Err(error) = act(&app, id, is_done).await {
                    log::error!("The button of a reminder did nothing: {error}");
                }
            });
        }
        (_, Some(_)) => {}
        (Some(id), None) => window::bring_to(app, Shown::Reminders { id: Some(id) }),
        (None, None) if id == REMINDERS => {
            window::bring_to(app, Shown::Reminders { id: None });
        }
        (None, None) => window::bring_to(app, Shown::Agents),
    }
}

/// Finishes a reminder, or puts it off for an hour from now. One that is gone by then, or done, is left alone.
pub(super) async fn act<R: Runtime>(
    app: &AppHandle<R>,
    id: Id,
    is_done: bool,
) -> Result<(), RecordError> {
    let records = app.state::<Records>().inner().clone();
    let Some((personal, all)) = all_of_person(&records).await? else {
        return Ok(());
    };
    let found = all.into_iter().find(|one| one.id == id);
    let Some(reminder) = found.filter(|one| one.done_at.is_none()) else {
        return Ok(());
    };
    let mut details = reminder.details;
    if !is_done {
        let (day, time) =
            notifications::later(notifications::here(OffsetDateTime::now_utc()), HOUR);
        details.day = day;
        details.time = Some(time);
    }
    records
        .change_reminder(personal, id, reminder.revision, details, is_done)
        .await?;
    app.state::<Windows>().changed("");
    app.state::<Notifications>().look_again();
    Ok(())
}
