//! For the tests, which read here what would have been drawn.

use std::sync::{Arc, Mutex, PoisonError};

use super::{Answered, Center, Notification, NotificationStanding};

/// Keeps them in place of drawing them, for the tests.
#[derive(Clone)]
pub struct Drawn {
    standing: Arc<Mutex<NotificationStanding>>,
    shown: Arc<Mutex<Vec<Notification>>>,
    /// Where they are written too, when another program looks at them.
    file: Option<&'static str>,
}

impl Drawn {
    /// Of a system that says yes when it is asked.
    pub fn new(standing: NotificationStanding) -> Self {
        Self {
            standing: Arc::new(Mutex::new(standing)),
            shown: Arc::default(),
            file: None,
        }
    }

    /// Writes them to a file too, each time that they change.
    #[must_use]
    pub fn written_to(self, file: &'static str) -> Self {
        Self {
            file: Some(file),
            ..self
        }
    }

    /// The ones that are in sight.
    pub fn shown(&self) -> Vec<Notification> {
        let shown = self.shown.lock();
        shown.unwrap_or_else(PoisonError::into_inner).clone()
    }

    fn change(&self, change: impl FnOnce(&mut Vec<Notification>)) {
        let mut shown = self.shown.lock().unwrap_or_else(PoisonError::into_inner);
        change(&mut shown);
        if let Some(file) = self.file {
            let written = serde_json::to_vec(&*shown).map(|json| std::fs::write(file, json));
            if !matches!(written, Ok(Ok(()))) {
                log::error!("The notifications could not be written down");
            }
        }
    }
}

impl Center for Drawn {
    fn standing(&self) -> Answered {
        let standing = *self.standing.lock().unwrap_or_else(PoisonError::into_inner);
        Box::pin(async move { standing })
    }

    fn ask(&self) -> Answered {
        let mut standing = self.standing.lock().unwrap_or_else(PoisonError::into_inner);
        if *standing == NotificationStanding::Undecided {
            *standing = NotificationStanding::Allowed;
        }
        drop(standing);
        self.standing()
    }

    fn show(&self, notification: Notification) {
        self.change(|shown| {
            shown.retain(|other| other.id != notification.id);
            shown.push(notification);
        });
    }

    fn withdraw(&self, ids: Vec<String>) {
        self.change(|shown| shown.retain(|other| !ids.contains(&other.id)));
    }
}
