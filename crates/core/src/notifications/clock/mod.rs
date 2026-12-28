//! What a clock on a wall shows, in the time of the Mac.

use std::time::Duration;

use chrono::{Local, Offset, TimeZone};
use time::{OffsetDateTime, PrimitiveDateTime, UtcOffset};

use crate::foundation::values::{Day, DayTime};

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
