use std::fmt;
use std::fmt::Display;

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use time::{Date, Month, Time};

/// A day of the calendar, such as `2027-01-11`: without a time and without a time zone, because it is the day where the
/// person is. Its year has four digits.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Day(Date);

impl Day {
    /// The day that `text` is, if it is one.
    pub fn parse(text: &str) -> Option<Self> {
        let mut parts = text.splitn(3, '-').map(|part| part.parse::<u16>().ok());
        let (year, month, day) = (parts.next()??, parts.next()??, parts.next()??);
        let month = Month::try_from(u8::try_from(month).ok()?).ok()?;
        let date = Date::from_calendar_date(i32::from(year), month, u8::try_from(day).ok()?);
        // Another way to write the day, such as with a sign or without a zero, is not taken.
        (date.ok().map(Self)).filter(|day| day.to_string() == text)
    }
}

impl From<Date> for Day {
    fn from(date: Date) -> Self {
        Self(date)
    }
}

impl From<Day> for Date {
    fn from(day: Day) -> Self {
        day.0
    }
}

impl Display for Day {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let (year, month, day) = self.0.to_calendar_date();
        write!(formatter, "{year:04}-{:02}-{day:02}", u8::from(month))
    }
}

impl Serialize for Day {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.collect_str(self)
    }
}

impl<'de> Deserialize<'de> for Day {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?)
            .ok_or_else(|| D::Error::custom("a day is not a date of four, two and two digits"))
    }
}

/// A time of a day by the minute, such as `09:30`, without a zone: it is by the clock where the person is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct DayTime(Time);

impl DayTime {
    /// The time that `text` is, if it is one.
    pub fn parse(text: &str) -> Option<Self> {
        let (hour, minute) = text.split_once(':')?;
        let time = Time::from_hms(hour.parse().ok()?, minute.parse().ok()?, 0);
        // Another way to write the time, such as with a sign or without a zero, is not taken.
        (time.ok().map(Self)).filter(|time| time.to_string() == text)
    }

    /// The minute that `time` is in.
    pub fn of(time: Time) -> Self {
        Self(time.truncate_to_minute())
    }

    pub fn get(self) -> Time {
        self.0
    }
}

impl Display for DayTime {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(formatter, "{:02}:{:02}", self.0.hour(), self.0.minute())
    }
}

impl Serialize for DayTime {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.collect_str(self)
    }
}

impl<'de> Deserialize<'de> for DayTime {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?)
            .ok_or_else(|| D::Error::custom("a time is not of two and two digits, up to 23:59"))
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_take_a_day_of_the_calendar_written_in_one_way() {
        for day in ["2027-01-11", "2028-02-29", "0999-12-31"] {
            let read: Day = from_value(json!(day)).expect("it is a day");
            assert_eq!(json!(read), json!(day));
        }
        for other in [
            "2027-02-29",
            "2027-13-01",
            "2027-1-11",
            "+2027-01-11",
            "2027-01-11T09:00:00Z",
            "2027-01",
            "12027-01-11",
            "",
            "Monday",
        ] {
            assert!(from_value::<Day>(json!(other)).is_err(), "{other}");
        }
    }

    #[test]
    fn should_take_a_time_in_one_way_alone() {
        for time in ["00:00", "09:30", "23:59"] {
            let read: DayTime = from_value(json!(time)).expect("it is a time");
            assert_eq!(json!(read), json!(time));
        }
        for other in ["24:00", "9:30", "09:60", "+9:30", "09:30:00", "0930", ""] {
            assert!(from_value::<DayTime>(json!(other)).is_err(), "{other}");
        }
    }
}
