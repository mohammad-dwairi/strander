//! Values that hold a rule of their own. Each refuses what breaks its rule while it is read, whether the page sent it or
//! a file holds it, so no other code checks it again.

use std::fmt::{self, Display};

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize, Serializer};
use time::{Date, Month, Time};
use uuid::{Uuid, Variant};

/// The id of a record: a version 7 UUID of the RFC 9562 variant, in canonical form, lowercase with hyphens.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize)]
pub struct Id(Uuid);

impl Id {
    /// The id that `text` is, if it is one.
    pub fn parse(text: &str) -> Option<Self> {
        Uuid::try_parse(text)
            .ok()
            .filter(|id| id.get_version_num() == 7 && id.get_variant() == Variant::RFC4122)
            .filter(|id| id.hyphenated().to_string() == text)
            .map(Self)
    }

    /// A new id. The page makes that of a record that it asks for, where it can.
    #[expect(clippy::new_without_default, reason = "no two are the same")]
    pub fn new() -> Self {
        Self(Uuid::now_v7())
    }
}

impl Display for Id {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        self.0.hyphenated().fmt(formatter)
    }
}

impl<'de> Deserialize<'de> for Id {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?)
            .ok_or_else(|| D::Error::custom("an id is not a version 7 UUID in canonical form"))
    }
}

/// One line of text that says something: not blank, without control characters, and at most `MAX` UTF-16 code units
/// long, as JavaScript counts a string's length. Blanks around it are cut.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct Line<const MAX: usize>(String);

impl<const MAX: usize> Line<MAX> {
    /// The line that `text` is.
    ///
    /// # Errors
    ///
    /// Fails with the rule that `text` breaks, and never with the text.
    pub fn parse(text: &str) -> Result<Self, String> {
        let line = text.trim();
        if line.is_empty() {
            return Err("a text is blank".into());
        }
        if line.chars().any(char::is_control) {
            return Err("a text holds a control character".into());
        }
        if line.encode_utf16().count() > MAX {
            return Err(format!("a text is longer than {MAX} UTF-16 code units"));
        }
        Ok(Self(line.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de, const MAX: usize> Deserialize<'de> for Line<MAX> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

/// What a person writes freely, over as many lines as they like, or nothing: without control characters but line ends and
/// tabs, and at most `MAX` UTF-16 code units long, as JavaScript counts a string's length. Blanks around it are cut.
#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize)]
pub struct Text<const MAX: usize>(String);

impl<const MAX: usize> Text<MAX> {
    /// The text that `text` is.
    ///
    /// # Errors
    ///
    /// Fails with the rule that `text` breaks, and never with the text.
    pub fn parse(text: &str) -> Result<Self, String> {
        let text = text.trim();
        if (text.chars()).any(|sign| sign.is_control() && !matches!(sign, '\n' | '\t')) {
            return Err("a text holds a control character".into());
        }
        if text.encode_utf16().count() > MAX {
            return Err(format!("a text is longer than {MAX} UTF-16 code units"));
        }
        Ok(Self(text.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de, const MAX: usize> Deserialize<'de> for Text<MAX> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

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

/// A whole number from `MIN` to `MAX`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct Whole<const MIN: i32, const MAX: i32>(i32);

impl<const MIN: i32, const MAX: i32> Whole<MIN, MAX> {
    /// The number that `number` is.
    ///
    /// # Errors
    ///
    /// Fails with the limits when it is not within them.
    pub fn new(number: i32) -> Result<Self, String> {
        if (MIN..=MAX).contains(&number) {
            Ok(Self(number))
        } else {
            Err(format!("a number is not from {MIN} to {MAX}"))
        }
    }

    pub fn get(self) -> i32 {
        self.0
    }
}

impl<'de, const MIN: i32, const MAX: i32> Deserialize<'de> for Whole<MIN, MAX> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::new(i32::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

/// A list of at most `MAX` things.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct List<T, const MAX: usize>(Vec<T>);

impl<T, const MAX: usize> List<T, MAX> {
    pub fn as_slice(&self) -> &[T] {
        &self.0
    }
}

impl<T, const MAX: usize> From<List<T, MAX>> for Vec<T> {
    fn from(list: List<T, MAX>) -> Self {
        list.0
    }
}

impl<T, const MAX: usize> TryFrom<Vec<T>> for List<T, MAX> {
    type Error = String;

    fn try_from(list: Vec<T>) -> Result<Self, Self::Error> {
        if list.len() > MAX {
            return Err(format!("a list has more than {MAX} entries"));
        }
        Ok(Self(list))
    }
}

impl<T, const MAX: usize> Default for List<T, MAX> {
    fn default() -> Self {
        Self(Vec::new())
    }
}

impl<'de, T: Deserialize<'de>, const MAX: usize> Deserialize<'de> for List<T, MAX> {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::try_from(Vec::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

/// A line is a text that is at least as long.
impl<const LINE: usize, const MAX: usize> From<Line<LINE>> for Text<MAX> {
    fn from(line: Line<LINE>) -> Self {
        const { assert!(LINE <= MAX, "the line can be longer than the text") };
        Self(line.0)
    }
}

/// Whether nobody sees this sign and it turns the direction of the text after it, so that it reads as something else.
pub(crate) fn turns_direction(sign: char) -> bool {
    matches!(sign, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

    #[test]
    fn should_take_a_version_7_uuid_in_canonical_form() {
        let text = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";

        let id: Id = from_value(json!(text)).expect("it is an id");

        assert_eq!(json!(id), json!(text));
    }

    #[test]
    fn should_refuse_any_other_id() {
        for other in [
            "0193B5E2-7C4A-7D3E-9F21-4A5B6C7D8E9F",
            "0193b5e27c4a7d3e9f214a5b6c7d8e9f",
            "{0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f}",
            "urn:uuid:0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f",
            "0193b5e2-7c4a-4d3e-9f21-4a5b6c7d8e9f",
            "0193b5e2-7c4a-7d3e-0f21-4a5b6c7d8e9f",
            "0193b5e2-7c4a-7d3e-cf21-4a5b6c7d8e9f",
            "00000000-0000-0000-0000-000000000000",
            "",
            "not an id",
        ] {
            assert!(from_value::<Id>(json!(other)).is_err(), "{other}");
        }
    }

    #[test]
    fn should_take_a_line_up_to_its_limit_in_utf16_code_units() {
        let read = |text: &str| from_value::<Line<4>>(json!(text)).ok().map(|line| line.0);

        assert_eq!(read("été").as_deref(), Some("été"));
        assert_eq!(read("😀😀").as_deref(), Some("😀😀"));
        assert_eq!(read("  abcd \n").as_deref(), Some("abcd"));
        assert_eq!(read("abcde"), None);
        assert_eq!(read("😀😀a"), None);
    }

    #[test]
    fn should_take_a_text_of_many_lines_or_none_up_to_its_limit() {
        let read = |text: &str| from_value::<Text<5>>(json!(text)).ok().map(|text| text.0);

        assert_eq!(read(" a\n\n\tb \n").as_deref(), Some("a\n\n\tb"));
        assert_eq!(read(" \n ").as_deref(), Some(""));
        assert_eq!(read("abcde").as_deref(), Some("abcde"));
        assert_eq!(read("abcdef"), None);
        assert_eq!(read("a\u{0}b"), None);
        assert_eq!(read("a\rb"), None);
    }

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

    #[test]
    fn should_take_a_whole_number_within_its_limits() {
        let read = |number| from_value::<Whole<-2, 3>>(number).ok().map(|whole| whole.0);

        assert_eq!(read(json!(-2)), Some(-2));
        assert_eq!(read(json!(3)), Some(3));
        assert_eq!(read(json!(-3)), None);
        assert_eq!(read(json!(4)), None);
        assert_eq!(read(json!(1.5)), None);
    }

    #[test]
    fn should_take_a_list_up_to_its_limit() {
        let read = |list| from_value::<List<u8, 2>>(list).ok().map(|list| list.0);

        assert_eq!(read(json!([])), Some(vec![]));
        assert_eq!(read(json!([1, 2])), Some(vec![1, 2]));
        assert_eq!(read(json!([1, 2, 3])), None);
        assert_eq!(read(json!([1, "2"])), None);
    }

    #[test]
    fn should_refuse_a_line_that_is_blank_or_is_none() {
        for other in [
            json!(""),
            json!(" \t\n"),
            json!("a\nb"),
            json!("a\u{0}b"),
            json!(3),
        ] {
            assert!(from_value::<Line<9>>(other.clone()).is_err(), "{other}");
        }
    }
}
