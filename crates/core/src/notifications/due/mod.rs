//! Which reminders are to be told now.

use std::time::Duration;

use serde::{Deserialize, Serialize};
use time::{Date, PrimitiveDateTime, Time};

use crate::foundation::values::{Day, DayTime, Id};
use crate::records::Reminder;

/// When the person is told of a reminder that has no time.
const MORNING: Time = time::macros::time!(09:00);

/// The day and the time that a reminder is for, by the clock where the person is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Due {
    day: Day,
    time: DayTime,
}

impl Due {
    pub(super) fn of(reminder: &Reminder) -> Self {
        let details = &reminder.details;
        Self {
            day: details.day,
            time: details.time.unwrap_or(DayTime::of(MORNING)),
        }
    }

    pub(super) fn get(self) -> PrimitiveDateTime {
        PrimitiveDateTime::new(Date::from(self.day), self.time.get())
    }
}

/// What there is to do about the reminders now.
#[derive(Debug, Default, PartialEq)]
pub struct Look {
    /// What the person is to be told of, the one that was due first at the start.
    pub due: Vec<Reminder>,
    /// The ones whose notification says nothing any more, because they were done, deleted or put off.
    pub over: Vec<Id>,
    /// How long it is until the next one is due.
    pub next: Option<Duration>,
}
