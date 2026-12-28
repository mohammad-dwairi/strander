//! What the person wants to be notified of, and whether they can be.

use std::sync::Arc;

use serde::Serialize;
use strander_core::foundation::local_files::LocalError;
use strander_core::notifications::NoticeChoices;
use ts_rs::TS;

use super::{NotificationStanding, Notifications, blocking};

/// What the person wants to be notified of on this Mac, and whether they can be.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct NotificationsState {
    pub choices: NoticeChoices,
    pub standing: NotificationStanding,
}

impl Notifications {
    pub(crate) async fn state(&self) -> NotificationsState {
        NotificationsState {
            choices: self.notices.choices(),
            standing: self.center.standing().await,
        }
    }

    /// Takes what the person wants to be notified of.
    pub(crate) async fn choose(&self, choices: NoticeChoices) -> Result<(), LocalError> {
        let notices = Arc::clone(&self.notices);
        blocking(move || notices.choose(choices)).await?
    }
}
