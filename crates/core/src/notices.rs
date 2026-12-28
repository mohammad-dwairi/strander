//! Which reminders the person is told of by a notification, and when. What draws one is not here.
//!
//! What was told is kept in a file of this Mac and not with the records, because another Mac tells of its own. Each reminder is told of
//! once for each time that it is for, however many windows there are. One that came due while Strander was not running is told
//! of when it runs again. One that was set for a time that had passed already is not.

use std::collections::BTreeMap;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use chrono::{Local, Offset, TimeZone};
use serde::{Deserialize, Serialize};
use time::{Date, OffsetDateTime, PrimitiveDateTime, Time, UtcOffset};
use ts_rs::TS;

use crate::local::{self, LocalError};
use crate::records::Reminder;
use crate::values::{Day, DayTime, Id};

const FILE: &str = "notifications.json";
const VERSION: u64 = 1;

/// When the person is told of a reminder that has no time.
const MORNING: Time = time::macros::time!(09:00);

/// What the person wants to be told of on this Mac.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NoticeChoices {
    /// A reminder, once it is due.
    pub reminders: bool,
    /// An AI app that waits for them while they are in another app.
    pub agents: bool,
}

impl Default for NoticeChoices {
    fn default() -> Self {
        Self {
            reminders: true,
            agents: true,
        }
    }
}

/// The day and the time that a reminder is for, by the clock where the person is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Due {
    day: Day,
    time: DayTime,
}

impl Due {
    fn of(reminder: &Reminder) -> Self {
        let details = &reminder.details;
        Self {
            day: details.day,
            time: details.time.unwrap_or(DayTime::of(MORNING)),
        }
    }

    fn get(self) -> PrimitiveDateTime {
        PrimitiveDateTime::new(Date::from(self.day), self.time.get())
    }
}

#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Kept {
    version: u64,
    choices: NoticeChoices,
    /// The reminders that the person was told of, and for when. Nothing before Strander looked for the first time.
    told: Option<BTreeMap<Id, Due>>,
}

impl Default for Kept {
    fn default() -> Self {
        Self {
            version: VERSION,
            choices: NoticeChoices::default(),
            told: None,
        }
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

/// What the person wants to be told of, and what they were told.
pub struct Notices {
    kept: Mutex<Kept>,
    /// Nothing when the file cannot be read, which is left as it is then.
    file: Option<PathBuf>,
}

impl Notices {
    /// The ones that are kept in `folder`. It blocks on the disk, as every function here that changes something does.
    pub fn kept_in(folder: &Path) -> Self {
        let path = folder.join(FILE);
        let (kept, file) = match local::read::<Kept>(&path, VERSION) {
            Ok(kept) => (kept.unwrap_or_default(), Some(path)),
            Err(error) => {
                log::error!("What the person was notified of could not be read: {error}");
                (Kept::default(), None)
            }
        };
        Self {
            kept: Mutex::new(kept),
            file,
        }
    }

    pub fn choices(&self) -> NoticeChoices {
        self.lock().choices
    }

    /// Takes what the person wants to be told of.
    ///
    /// # Errors
    ///
    /// Fails when it cannot be kept. Nothing is changed then.
    pub fn choose(&self, choices: NoticeChoices) -> Result<(), LocalError> {
        let mut kept = self.lock();
        let before = kept.choices;
        kept.choices = choices;
        self.write(&kept).inspect_err(|_| kept.choices = before)
    }

    /// Finds what is due among all of the reminders, and notes that the person is told of it. While they do not want to be, it
    /// is noted all the same, so that nothing old comes once they do.
    ///
    /// The first time ever, what is late already stays untold: it was there before there were notifications.
    pub fn look(
        &self,
        reminders: &[Reminder],
        now: OffsetDateTime,
        clock: impl Fn(OffsetDateTime) -> PrimitiveDateTime,
    ) -> Look {
        let mut kept = self.lock();
        let here = clock(now);
        let is_first = kept.told.is_none();
        let before = kept.told.take().unwrap_or_default();
        let mut told = BTreeMap::new();
        let mut look = Look::default();
        for reminder in reminders.iter().filter(|one| one.done_at.is_none()) {
            let due = Due::of(reminder);
            // Also when the clock went back since, as it does for who travels west.
            if before.get(&reminder.id) == Some(&due) {
                told.insert(reminder.id, due);
                continue;
            }
            let left = due.get() - here;
            if left.is_positive() {
                let left = left.unsigned_abs();
                look.next = Some(look.next.map_or(left, |next| next.min(left)));
                continue;
            }
            if due.get() <= clock(reminder.updated_at) {
                continue;
            }
            told.insert(reminder.id, due);
            if !is_first && kept.choices.reminders {
                look.due.push(reminder.clone());
            }
        }
        look.due.sort_by_key(Due::of);
        look.over = (before.iter())
            .filter(|(id, due)| told.get(id) != Some(due))
            .map(|(id, _)| *id)
            .collect();
        let is_same = !is_first && told == before;
        kept.told = Some(told);
        // It is written before anybody is told, so that an abrupt end never has them told twice.
        if !is_same && let Err(error) = self.write(&kept) {
            log::error!("What the person is notified of could not be kept: {error}");
        }
        look
    }

    fn write(&self, kept: &Kept) -> Result<(), LocalError> {
        match &self.file {
            Some(file) => local::write(file, kept),
            None => Ok(()),
        }
    }

    fn lock(&self) -> MutexGuard<'_, Kept> {
        self.kept.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// The day and the time of a moment by the clock of this Mac, wherever it is by now.
pub fn here(moment: OffsetDateTime) -> PrimitiveDateTime {
    let offset = Local
        .timestamp_opt(moment.unix_timestamp(), 0)
        .single()
        .map_or(0, |local| local.offset().fix().local_minus_utc());
    let offset = UtcOffset::from_whole_seconds(offset).unwrap_or(UtcOffset::UTC);
    let local = moment.to_offset(offset);
    PrimitiveDateTime::new(local.date(), local.time())
}

/// The day and the minute that a person means by "in a while", which has not begun yet when that time is over.
pub fn later(now: PrimitiveDateTime, wait: Duration) -> (Day, DayTime) {
    let moment = now + wait;
    let minute = moment.replace_time(moment.time().truncate_to_minute());
    let after = if minute == moment {
        minute
    } else {
        minute + Duration::from_secs(60)
    };
    (Day::from(after.date()), DayTime::of(after.time()))
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};
    use time::macros::datetime;

    use super::*;

    const RIYADH: UtcOffset = time::macros::offset!(+3);

    fn riyadh(moment: OffsetDateTime) -> PrimitiveDateTime {
        let local = moment.to_offset(RIYADH);
        PrimitiveDateTime::new(local.date(), local.time())
    }

    fn id(last: usize) -> Id {
        Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
    }

    /// One that was set on the evening of the 10th.
    fn reminder(number: usize, day: &str, time: Option<&str>) -> Reminder {
        let set = "2027-01-10T18:00:00Z";
        from_value(json!({
            "id": id(number), "revision": 1, "details": {"text": "Ask Lina", "day": day, "time": time},
            "doneAt": null, "createdAt": set, "updatedAt": set,
        }))
        .unwrap()
    }

    /// The ones that the person is told of at a time in Riyadh.
    fn told(notices: &Notices, reminders: &[Reminder], at: PrimitiveDateTime) -> Vec<Id> {
        let look = notices.look(reminders, at.assume_offset(RIYADH), riyadh);
        look.due.iter().map(|one| one.id).collect()
    }

    /// Those of a Strander that has looked before.
    fn notices(folder: &Path) -> Notices {
        let notices = Notices::kept_in(folder);
        told(&notices, &[], datetime!(2027-01-10 12:00));
        notices
    }

    #[test]
    fn should_tell_of_each_reminder_once_at_its_time_or_in_the_morning() {
        let folder = tempfile::tempdir().unwrap();
        let notices = notices(folder.path());
        let all = [
            reminder(1, "2027-01-11", Some("15:30")),
            reminder(2, "2027-01-11", None),
        ];

        assert_eq!(told(&notices, &all, datetime!(2027-01-11 08:59:59)), []);
        assert_eq!(told(&notices, &all, datetime!(2027-01-11 09:00)), [id(2)]);
        assert_eq!(told(&notices, &all, datetime!(2027-01-11 09:01)), []);
        assert_eq!(told(&notices, &all, datetime!(2027-01-11 15:30)), [id(1)]);
        assert_eq!(told(&notices, &all, datetime!(2027-01-12 09:00)), []);
    }

    #[test]
    fn should_tell_of_all_that_came_due_while_strander_was_not_there_and_of_none_twice() {
        let folder = tempfile::tempdir().unwrap();
        let all = [
            reminder(1, "2027-01-12", None),
            reminder(2, "2027-01-11", Some("15:30")),
            reminder(3, "2027-01-11", None),
        ];
        let first = notices(folder.path());
        assert_eq!(told(&first, &all, datetime!(2027-01-11 10:00)), [id(3)]);
        drop(first);

        let next = Notices::kept_in(folder.path());
        assert_eq!(
            told(&next, &all, datetime!(2027-01-13 10:00)),
            [id(2), id(1)]
        );
        let last = Notices::kept_in(folder.path());
        assert_eq!(told(&last, &all, datetime!(2027-01-13 10:01)), []);
    }

    #[test]
    fn should_tell_nothing_of_what_was_late_before_there_were_notifications() {
        let folder = tempfile::tempdir().unwrap();
        let notices = Notices::kept_in(folder.path());
        let all = [
            reminder(1, "2027-01-11", None),
            reminder(2, "2027-01-14", None),
        ];

        assert_eq!(told(&notices, &all, datetime!(2027-01-13 10:00)), []);
        assert_eq!(told(&notices, &all, datetime!(2027-01-14 10:00)), [id(2)]);
    }

    #[test]
    fn should_tell_nothing_of_a_time_that_had_passed_when_it_was_set() {
        let folder = tempfile::tempdir().unwrap();
        let notices = notices(folder.path());
        // It was set at nine in the evening there.
        let all = [
            reminder(1, "2027-01-10", None),
            reminder(2, "2027-01-10", Some("21:00")),
            reminder(3, "2027-01-10", Some("21:01")),
        ];

        assert_eq!(told(&notices, &all, datetime!(2027-01-10 21:01)), [id(3)]);
    }

    #[test]
    fn should_tell_again_once_it_is_put_off_and_take_the_first_notification_back() {
        let folder = tempfile::tempdir().unwrap();
        let notices = notices(folder.path());
        let mut one = reminder(1, "2027-01-11", None);
        told(
            &notices,
            std::slice::from_ref(&one),
            datetime!(2027-01-11 09:00),
        );
        one.details.time = DayTime::parse("10:05");
        one.updated_at = datetime!(2027-01-11 09:05).assume_offset(RIYADH);

        let now = datetime!(2027-01-11 09:05).assume_offset(RIYADH);
        let look = notices.look(std::slice::from_ref(&one), now, riyadh);
        assert_eq!((look.due, look.over), (vec![], vec![id(1)]));
        assert_eq!(look.next, Some(Duration::from_secs(3600)));
        assert_eq!(told(&notices, &[one], datetime!(2027-01-11 10:05)), [id(1)]);
    }

    #[test]
    fn should_take_the_notification_back_of_what_is_done_or_deleted() {
        let folder = tempfile::tempdir().unwrap();
        let notices = notices(folder.path());
        let mut all = vec![
            reminder(1, "2027-01-11", None),
            reminder(2, "2027-01-11", None),
        ];
        let now = datetime!(2027-01-11 09:00);
        assert_eq!(told(&notices, &all, now), [id(1), id(2)]);
        all[0].done_at = Some(now.assume_offset(RIYADH));
        all.truncate(1);

        let look = notices.look(&all, now.assume_offset(RIYADH), riyadh);
        assert_eq!((look.due, look.over), (vec![], vec![id(1), id(2)]));
    }

    #[test]
    fn should_tell_nothing_while_it_is_off_nor_of_that_time_afterwards() {
        let folder = tempfile::tempdir().unwrap();
        let notices = notices(folder.path());
        let all = [
            reminder(1, "2027-01-11", None),
            reminder(2, "2027-01-12", None),
        ];
        let choices = |reminders| NoticeChoices {
            reminders,
            agents: true,
        };
        notices.choose(choices(false)).unwrap();
        assert_eq!(told(&notices, &all, datetime!(2027-01-11 09:00)), []);
        assert!(!Notices::kept_in(folder.path()).choices().reminders);

        notices.choose(choices(true)).unwrap();
        assert_eq!(told(&notices, &all, datetime!(2027-01-12 09:00)), [id(2)]);
    }

    #[test]
    fn should_not_tell_twice_where_the_clock_goes_back() {
        let folder = tempfile::tempdir().unwrap();
        let notices = notices(folder.path());
        let all = [reminder(1, "2027-01-11", None)];
        let now = datetime!(2027-01-11 09:00).assume_offset(RIYADH);
        assert_eq!(notices.look(&all, now, riyadh).due.len(), 1);

        // The person flies to London and it is nine there three hours later.
        let london =
            |moment: OffsetDateTime| riyadh(moment.to_offset(UtcOffset::UTC) - RIYADH_AHEAD);
        let nine = now + RIYADH_AHEAD;
        assert_eq!(london(nine), datetime!(2027-01-11 09:00));
        notices.look(&all, now + Duration::from_secs(60), london);
        assert_eq!(notices.look(&all, nine, london).due, []);
    }
    const RIYADH_AHEAD: Duration = Duration::from_secs(3 * 3600);

    #[test]
    fn should_leave_a_file_of_a_newer_strander_as_it_is() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join(FILE);
        let newer = r#"{"version": 2}"#;
        std::fs::write(&path, newer).unwrap();
        let notices = notices(folder.path());
        let all = [reminder(1, "2027-01-11", None)];

        assert_eq!(told(&notices, &all, datetime!(2027-01-11 09:00)), [id(1)]);
        assert_eq!(told(&notices, &all, datetime!(2027-01-11 09:01)), []);
        assert_eq!(std::fs::read_to_string(&path).unwrap(), newer);
    }

    #[test]
    fn should_put_off_to_a_whole_minute_and_over_midnight() {
        let hour = Duration::from_secs(3600);
        let said = |now| {
            let (day, time) = later(now, hour);
            format!("{day} {time}")
        };

        assert_eq!(said(datetime!(2027-01-11 09:00)), "2027-01-11 10:00");
        assert_eq!(said(datetime!(2027-01-11 09:00:01)), "2027-01-11 10:01");
        assert_eq!(said(datetime!(2027-12-31 23:30:59)), "2028-01-01 00:31");
    }
}
