//! For a system or a build that has no notifications.

use super::{Answered, Center, Notification, NotificationStanding};

/// Everywhere that nothing can be drawn.
pub(in crate::notifications) struct Nowhere;

impl Center for Nowhere {
    fn standing(&self) -> Answered {
        Box::pin(async { NotificationStanding::Unavailable })
    }

    fn ask(&self) -> Answered {
        self.standing()
    }

    fn show(&self, _: Notification) {}

    fn withdraw(&self, _: Vec<String>) {}
}
