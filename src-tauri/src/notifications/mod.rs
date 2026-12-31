//! The notifications of the system: a reminder that is due, and an AI app that waits for the person while they are in another app.
//!
//! The core of Strander looks for both and not a page, so each comes once however many windows there are, and also when the last
//! one is closed. `strander_core::notifications` says which reminders are due. The system is asked whether Strander may notify only once
//! there is something to be notified of.
//!
//! [`sources`] has what there is to be notified of, [`center`] draws it, and [`press`] does what a press on one means.

mod center;
mod press;
mod settings;
mod sources;

use std::path::Path;
use std::sync::Arc;

use strander_core::foundation::local_files::LocalError;
use strander_core::notifications::{NoticeChoices, Notices};
use tauri::{AppHandle, Manager, Runtime};
use tokio::sync::Notify;

use crate::window::Windows;

#[cfg(any(test, feature = "e2e"))]
pub use center::Drawn;
pub use center::{Center, Notification, NotificationStanding};
pub use press::pressed;
pub use settings::NotificationsState;

/// The notifications of the app.
pub struct Notifications {
    notices: Arc<Notices>,
    center: Box<dyn Center>,
    /// Told when a reminder was changed, so that nobody waits for the next look.
    changed: Notify,
}

impl Notifications {
    /// The choices that are kept in `folder`, and what draws the notifications.
    pub fn new(folder: &Path, center: impl Center + 'static) -> Self {
        Self {
            notices: Arc::new(Notices::kept_in(folder)),
            center: Box::new(center),
            changed: Notify::new(),
        }
    }

    /// The ones of the system. A press on one comes back to `app`.
    pub fn of_system<R: Runtime>(folder: &Path, app: &AppHandle<R>) -> Self {
        #[cfg(target_os = "macos")]
        {
            let app = app.clone();
            let press = move |id: &str, button: Option<&str>| pressed(&app, id, button);
            if let Some(center) = center::Mac::new(Box::new(press)) {
                return Self::new(folder, center);
            }
        }
        let _ = app;
        Self::new(folder, center::Nowhere)
    }

    /// Has the reminders looked at now.
    pub(crate) fn look_again(&self) {
        self.changed.notify_one();
    }
}

async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> T + Send + 'static,
) -> Result<T, LocalError> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| LocalError::Io(std::io::Error::other(error)))
}

/// Follows the reminders and the apps for as long as Strander runs.
pub fn start<R: Runtime>(app: &AppHandle<R>) {
    tauri::async_runtime::spawn(sources::reminders::follow(app.clone()));
    tauri::async_runtime::spawn(sources::agents::follow(app.clone()));
}

/// Asks the person whether Strander may notify them, if nobody did yet and they want to be. It is called when there is something to be
/// notified of, and it does not wait for the answer.
pub(crate) fn ask_when_new<R: Runtime>(
    app: &AppHandle<R>,
    wants: impl FnOnce(NoticeChoices) -> bool,
) {
    if wants(app.state::<Notifications>().notices.choices()) {
        let app = app.clone();
        tauri::async_runtime::spawn(async move { allowed(&app).await });
    }
}

/// Whether Strander may notify, which the person is asked the first time.
async fn allowed<R: Runtime>(app: &AppHandle<R>) -> bool {
    let notifications = app.state::<Notifications>();
    let standing = match notifications.center.standing().await {
        NotificationStanding::Undecided => {
            let standing = notifications.center.ask().await;
            // Every page says whether it works.
            app.state::<Windows>().changed("");
            standing
        }
        known => known,
    };
    standing == NotificationStanding::Allowed
}

fn show<R: Runtime>(app: &AppHandle<R>, notification: Notification) {
    let app = app.clone();
    // The person can take their time to answer, and what is due next does not wait for that.
    tauri::async_runtime::spawn(async move {
        if allowed(&app).await {
            app.state::<Notifications>().center.show(notification);
        }
    });
}
