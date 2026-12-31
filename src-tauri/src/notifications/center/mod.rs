//! What draws the notifications: the system, or whatever stands for it.

#[cfg(any(test, feature = "e2e"))]
mod drawn;
#[cfg(target_os = "macos")]
mod macos;
mod none;

use std::future::Future;
use std::pin::Pin;

use serde::Serialize;
use ts_rs::TS;

#[cfg(any(test, feature = "e2e"))]
pub use drawn::Drawn;
#[cfg(target_os = "macos")]
pub(super) use macos::Mac;
pub(super) use none::Nowhere;

/// The buttons of the notification of one reminder.
pub(super) const DONE: &str = "done";
pub(super) const LATER: &str = "later";

/// Whether the system lets Strander notify.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum NotificationStanding {
    /// This system or this build has no notifications.
    Unavailable,
    /// The person was not asked yet.
    Undecided,
    Allowed,
    Refused,
}

/// One notification, as the system is given it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Notification {
    pub id: String,
    pub title: String,
    pub body: String,
    /// Whether it has the buttons of a reminder.
    pub has_buttons: bool,
}

/// What the system says once it knows.
pub type Answered = Pin<Box<dyn Future<Output = NotificationStanding> + Send>>;

/// What draws the notifications.
pub trait Center: Send + Sync {
    fn standing(&self) -> Answered;
    /// Asks the person, and waits for what they say.
    fn ask(&self) -> Answered;
    fn show(&self, notification: Notification);
    /// Takes notifications back that say nothing any more.
    fn withdraw(&self, ids: Vec<String>);
}
