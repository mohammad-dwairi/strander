use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};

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

/// The signs of a text of somebody else as one line, without those that nobody sees or that turn its direction.
pub(crate) fn one_line(text: &str) -> impl Iterator<Item = char> {
    (text.chars())
        .filter(|sign| !turns_direction(*sign))
        .map(|sign| if sign.is_control() { ' ' } else { sign })
}

/// The start of a text, as long as a [`Line`] or a [`Text`] of `most` can be.
pub(crate) fn start_of(text: &str, most: usize) -> String {
    let mut length = 0;
    (text.chars())
        .take_while(|sign| {
            length += sign.len_utf16();
            length <= most
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use serde_json::{from_value, json};

    use super::*;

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
