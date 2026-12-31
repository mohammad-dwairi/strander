//! What a tour of the code is made of: what all of it is about, and one step after the other, most with the lines that they explain.
//! It keeps where these lines were and never what stood in them, so the code is always read from where it is.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::foundation::values::{CommitId, Line, List, Text, Way, Whole};

/// The most that the texts of a tour hold together, in UTF-16 code units. It is saved whole at each change.
const MOST_TEXT: usize = 200_000;

type LineNumber = Whole<1, 9_999_999>;

/// A walk through code that is read one step after the other.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(try_from = "Unchecked")]
#[ts(export)]
pub struct Tour {
    /// The full picture, which is read before the first step. Markdown.
    #[ts(type = "string")]
    pub text: Text<10_000>,
    #[ts(as = "Vec<TourStep>")]
    pub steps: List<TourStep, { Tour::MOST_STEPS }>,
}

/// One stop of a tour.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct TourStep {
    #[ts(type = "string")]
    pub title: Line<120>,
    /// Markdown.
    #[ts(type = "string")]
    pub text: Text<10_000>,
    /// What stands beside the text, or nothing for a step that says all in its text, such as with a diagram or a canvas.
    pub code: Option<TourCode>,
}

/// The code that a step explains.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(try_from = "UncheckedCode")]
#[ts(export)]
pub struct TourCode {
    /// The name of the folder of a codebase and the way in it, such as `shop/src/Price.java`, as in a link to a file. It has
    /// no id, so that it holds when the folder is linked again.
    #[ts(type = "string")]
    pub file: Way,
    /// The lines that it is about, or nothing for the whole file.
    pub lines: Option<TourLines>,
    /// The commit that the lines were counted in, by which they are found again when the file changed. Each step has its own,
    /// because one can be brought up to date without the others.
    #[ts(type = "string | null")]
    pub commit: Option<CommitId>,
}

/// The first and the last of some lines, from 1.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct TourLines {
    #[ts(type = "number")]
    pub from: LineNumber,
    #[ts(type = "number")]
    pub to: LineNumber,
}

/// What a tour is read from, before its length is checked.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Unchecked {
    text: Text<10_000>,
    steps: List<TourStep, { Tour::MOST_STEPS }>,
}

/// What the code of a step is read from, before its file and its lines are checked.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UncheckedCode {
    file: Way,
    lines: Option<TourLines>,
    commit: Option<CommitId>,
}

impl Tour {
    /// The most steps that one has.
    pub const MOST_STEPS: usize = 50;

    /// The tour with these parts.
    ///
    /// # Errors
    ///
    /// Fails when its texts are too long together.
    pub fn new(
        text: Text<10_000>,
        steps: List<TourStep, { Tour::MOST_STEPS }>,
    ) -> Result<Self, &'static str> {
        let texts = steps.as_slice().iter().map(|step| step.text.as_str());
        let length: usize = (texts.chain([text.as_str()]))
            .map(|text| text.encode_utf16().count())
            .sum();
        if length > MOST_TEXT {
            return Err("the texts of a tour are too long together");
        }
        Ok(Self { text, steps })
    }
}

impl TourCode {
    /// Some lines of a file, or all of it.
    ///
    /// # Errors
    ///
    /// Fails when the file is not within a codebase, and when the lines end before they start.
    pub fn new(
        file: Way,
        lines: Option<TourLines>,
        commit: Option<CommitId>,
    ) -> Result<Self, &'static str> {
        if !file.as_str().contains('/') {
            return Err(
                "a file begins with the name of the folder of its codebase, as in shop/src/Price.java",
            );
        }
        if lines.is_some_and(|lines| lines.to.get() < lines.from.get()) {
            return Err("the lines of a step end before they start");
        }
        Ok(Self {
            file,
            lines,
            commit,
        })
    }
}

impl TryFrom<Unchecked> for Tour {
    type Error = &'static str;

    fn try_from(Unchecked { text, steps }: Unchecked) -> Result<Self, Self::Error> {
        Self::new(text, steps)
    }
}

impl TryFrom<UncheckedCode> for TourCode {
    type Error = &'static str;

    fn try_from(
        UncheckedCode {
            file,
            lines,
            commit,
        }: UncheckedCode,
    ) -> Result<Self, Self::Error> {
        Self::new(file, lines, commit)
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, from_value, json, to_value};

    use super::*;

    fn step() -> Value {
        json!({"title": "The price is asked for once", "text": "It is **kept**.", "code": {"file": "shop/src/price.ts",
            "lines": {"from": 6, "to": 9}, "commit": "4f1c2ab09d3e5f60718293a4b5c6d7e8f9012345"}})
    }

    fn read(steps: &[Value]) -> Result<Tour, serde_json::Error> {
        from_value(json!({"text": "One press on Pay.", "steps": steps}))
    }

    #[test]
    fn should_write_a_tour_as_it_was_read() {
        let mut whole_file = step();
        whole_file["code"]["lines"] = Value::Null;
        whole_file["code"]["commit"] = Value::Null;
        let mut only_words = step();
        only_words["code"] = Value::Null;
        let whole = json!({"text": "One press on Pay.", "steps": [step(), whole_file, only_words]});

        let tour: Tour = from_value(whole.clone()).expect("it is a tour");

        assert_eq!(to_value(tour).unwrap(), whole);
    }

    #[test]
    fn should_refuse_a_step_that_breaks_a_rule() {
        for (part, value) in [
            ("/title", json!("")),
            ("/text", json!("a".repeat(10_001))),
            ("/code/file", json!("price.ts")),
            ("/code/file", json!("shop/../../etc/passwd")),
            ("/code/file", json!("/etc/passwd")),
            ("/code/file", json!("shop/.git/config")),
            ("/code/lines", json!({"from": 9, "to": 6})),
            ("/code/lines", json!({"from": 0, "to": 6})),
            ("/code/commit", json!("main")),
        ] {
            let mut step = step();
            *step.pointer_mut(part).unwrap() = value;
            assert!(read(&[step]).is_err(), "{part}");
        }
        let mut copied = step();
        copied["code"]["snippet"] = json!("const once = 1");
        assert!(read(&[copied]).is_err());
    }

    #[test]
    fn should_refuse_more_than_a_save_should_carry() {
        let mut long = step();
        long["text"] = json!("a".repeat(10_000));

        assert!(read(&vec![step(); 50]).is_ok());
        assert!(read(&vec![step(); 51]).is_err());
        assert!(read(&vec![long.clone(); 19]).is_ok());
        assert!(read(&vec![long; 20]).is_err());
    }
}
