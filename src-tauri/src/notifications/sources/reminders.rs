//! The reminders that are due.

use std::sync::Arc;
use std::time::Duration;

use strander_core::foundation::local_files::LocalError;
use strander_core::foundation::values::Id;
use strander_core::notifications::{self, Look};
use strander_core::records::{RecordError, Records, Reminder};
use tauri::{AppHandle, Manager, Runtime};
use time::OffsetDateTime;
use tokio::time::timeout;

use crate::notifications::{Notification, Notifications, blocking, show};

/// How long the reminders are not looked at. The Mac can have slept meanwhile, which no timer counts.
const LONGEST_REST: Duration = Duration::from_secs(30);
/// How many reminders one notification names.
const NAMED: usize = 4;

/// The start of the id of a notification of one reminder. One that has the id of another takes its place.
pub(in crate::notifications) const REMINDER: &str = "reminder:";
/// The id of the one for several.
pub(in crate::notifications) const REMINDERS: &str = "reminders";

/// Personal, and every reminder.
pub(in crate::notifications) async fn all_of_person(
    records: &Records,
) -> Result<Option<(Id, Vec<Reminder>)>, RecordError> {
    let workspaces = records.list_workspaces().await?;
    let Some(personal) = workspaces.iter().find(|one| one.is_personal) else {
        return Ok(None);
    };
    let reminders = records.list_reminders(personal.id).await?;
    Ok(Some((personal.id, reminders)))
}

/// Tells of each one once it is due.
pub(in crate::notifications) async fn follow<R: Runtime>(app: AppHandle<R>) {
    let notifications = app.state::<Notifications>();
    let mut is_failing = false;
    loop {
        let rest = match look(&app, OffsetDateTime::now_utc()).await {
            Ok(next) => {
                is_failing = false;
                next.map_or(LONGEST_REST, |next| next.min(LONGEST_REST))
            }
            Err(error) => {
                // Once, and not at every look.
                if !std::mem::replace(&mut is_failing, true) {
                    log::error!("The reminders could not be looked at: {error}");
                }
                LONGEST_REST
            }
        };
        // Either way it is time to look.
        let _ = timeout(rest, notifications.changed.notified()).await;
    }
}

/// Shows what is due, and says how long it is until something is.
async fn look<R: Runtime>(
    app: &AppHandle<R>,
    now: OffsetDateTime,
) -> Result<Option<Duration>, LookError> {
    let records = app.state::<Records>().inner().clone();
    let all = all_of_person(&records)
        .await?
        .map_or(Vec::new(), |(_, all)| all);
    let notifications = app.state::<Notifications>();
    let notices = Arc::clone(&notifications.notices);
    let look = blocking(move || notices.look(&all, now, notifications::here));
    let Look { due, over, next } = look.await?;
    if !over.is_empty() {
        let over = over.iter().map(|id| format!("{REMINDER}{id}"));
        notifications.center.withdraw(over.collect());
    }
    if let Some(notification) = of_reminders(&due) {
        show(app, notification);
    }
    Ok(next)
}

#[derive(Debug, thiserror::Error)]
enum LookError {
    #[error(transparent)]
    Records(#[from] RecordError),
    #[error(transparent)]
    Notices(#[from] LocalError),
}

/// One for all that are due at once, so that nobody who comes back finds a pile of them.
fn of_reminders(due: &[Reminder]) -> Option<Notification> {
    let text = |reminder: &Reminder| reminder.details.text.as_str().to_owned();
    match due {
        [] => None,
        [one] => Some(Notification {
            id: format!("{REMINDER}{}", one.id),
            title: "Reminder".into(),
            body: text(one),
            has_buttons: true,
        }),
        many => {
            let mut lines: Vec<_> = many.iter().take(NAMED).map(text).collect();
            if many.len() > NAMED {
                lines.push(format!("and {} more", many.len() - NAMED));
            }
            Some(Notification {
                id: REMINDERS.into(),
                title: format!("{} reminders", many.len()),
                body: lines.join("\n"),
                has_buttons: false,
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use tokio::time::sleep;

    use super::*;
    use crate::notifications::press::{HOUR, act};
    use crate::notifications::{Drawn, NotificationStanding};
    use crate::window::Windows;

    fn reminder(text: &str) -> Reminder {
        let now = "2027-01-11T06:00:00Z";
        from_value(json!({
            "id": "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ed0", "revision": 1, "doneAt": null, "createdAt": now, "updatedAt": now,
            "details": {"text": text, "day": "2027-01-11", "time": null},
        }))
        .unwrap()
    }

    #[tokio::test]
    async fn should_show_a_reminder_when_it_is_due_and_take_it_back_once_it_is_done() {
        let folder = tempfile::tempdir().unwrap();
        let records = Records::new(folder.path());
        let drawn = Drawn::new(NotificationStanding::Undecided);
        let app = tauri::test::mock_builder()
            .manage(records.clone())
            .manage(Windows::default())
            .manage(Notifications::new(folder.path(), drawn.clone()))
            .build(tauri::test::mock_context(tauri::test::noop_assets()))
            .unwrap();
        let app = app.handle();
        let now = OffsetDateTime::now_utc();
        look(app, now).await.unwrap();
        let personal = records.list_workspaces().await.unwrap()[0].id;
        let (day, time) = notifications::later(notifications::here(now), HOUR);
        let details = from_value(json!({"text": "Call the bank", "day": day, "time": time}));
        let (id, details) = (Id::new(), details.unwrap());
        (records.create_reminder(personal, id, details).await).unwrap();

        let next = look(app, now).await.unwrap().unwrap();
        assert!(
            next >= HOUR && next < HOUR + Duration::from_secs(61),
            "{next:?}"
        );
        assert_eq!(drawn.shown(), []);
        assert_eq!(look(app, now + next).await.unwrap(), None);
        while drawn.shown().is_empty() {
            sleep(Duration::from_millis(5)).await;
        }
        assert_eq!(drawn.shown()[0].body, "Call the bank");
        assert!(drawn.shown()[0].has_buttons);

        act(app, id, true).await.unwrap();
        look(app, now + next).await.unwrap();
        assert_eq!(drawn.shown(), []);
    }

    #[test]
    fn should_say_one_reminder_with_its_buttons_and_several_in_one() {
        let all: Vec<_> = (1..=6)
            .map(|number| reminder(&format!("Call {number}")))
            .collect();
        let said = |count: usize| of_reminders(&all[..count]);

        assert_eq!(said(0), None);
        let one = said(1).unwrap();
        assert_eq!((one.body.as_str(), one.has_buttons), ("Call 1", true));
        let two = said(2).unwrap();
        assert_eq!(two.title, "2 reminders");
        assert_eq!(
            (two.body.as_str(), two.has_buttons),
            ("Call 1\nCall 2", false)
        );
        assert_eq!(
            said(6).unwrap().body,
            "Call 1\nCall 2\nCall 3\nCall 4\nand 2 more"
        );
    }
}
