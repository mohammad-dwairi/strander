//! A change of a part of a text, which leaves everything else as it was.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::Text;
use strander_core::records::RecordError;

use crate::actions::given::text;
use crate::actions::refusal::Refusal;

/// A part of the text to replace.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct Replacement {
    /// The words as they are written now. They have to be there exactly once.
    pub(super) find: String,
    /// What stands there instead.
    pub(super) with: String,
}

/// Puts a new text in the place of the one that is written, or other words in the place of a few of it.
pub(super) fn rewrite<const MAX: usize>(
    written: &mut Text<MAX>,
    (field, whole): (&str, Option<&str>),
    replace: Option<&[Replacement]>,
    is_last_read: bool,
) -> Result<(), Refusal> {
    match (whole, replace) {
        (Some(_), Some(_)) => {
            return Err(Refusal(format!(
                "Give either `{field}` or `replace`, and not both."
            )));
        }
        (Some(whole), None) => *written = text(field, whole)?,
        (None, Some(parts)) => {
            // The words to find are those of the revision that was read, so say that first.
            if !is_last_read {
                return Err(RecordError::ItemChanged.into());
            }
            let mut whole = written.as_str().to_owned();
            for part in parts {
                let count = match part.find.is_empty() {
                    true => 0,
                    false => whole.matches(&part.find).count(),
                };
                if count != 1 {
                    return Err(Refusal(format!(
                        "Nothing was changed. The words to find have to be in the text exactly once, and these are there {count} times: {}",
                        shortened(&part.find)
                    )));
                }
                whole = whole.replacen(&part.find, &part.with, 1);
            }
            *written = text("replace", &whole)?;
        }
        (None, None) => {}
    }
    Ok(())
}

fn shortened(text: &str) -> String {
    match text.char_indices().nth(120) {
        Some((end, _)) => format!("{}…", &text[..end]),
        None => text.to_owned(),
    }
}
