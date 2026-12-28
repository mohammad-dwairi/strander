//! The search for files by their names, and for text in them.

mod listing;
mod names;
mod search;

use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};
use ts_rs::TS;

use super::Code;
use super::failure::CodeError;
use crate::foundation::values::Way;

/// The most files that a search by name gives.
pub const MOST_FOUND_FILES: usize = 100;

/// The most lines that a search for a text gives.
pub const MOST_FOUND_LINES: usize = 200;

/// The longest text to look for, in characters.
const LONGEST: usize = 200;

impl Code {
    /// The files whose names fit to `sought`, the best ones first.
    ///
    /// # Errors
    ///
    /// Fails when the folder of the codebase is not there.
    pub async fn find_files(&self, sought: Sought) -> Result<FoundFiles, CodeError> {
        self.on_disk(move |root| Ok(search::files(root, &sought)))
            .await
    }

    /// The lines of the files that have `sought` in them, without telling capitals apart. Only a file that can be opened
    /// is looked through.
    ///
    /// # Errors
    ///
    /// Fails when the folder of the codebase is not there.
    pub async fn find_lines(&self, sought: Sought) -> Result<FoundLines, CodeError> {
        self.on_disk(move |root| search::lines(root, &sought)).await
    }
}

/// What a person looks for: a part of one line.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Sought(String);

impl<'de> Deserialize<'de> for Sought {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        if text.trim().is_empty() {
            return Err(D::Error::custom("there is nothing to look for"));
        }
        if text.chars().count() > LONGEST {
            return Err(D::Error::custom("a text to look for is too long"));
        }
        if text.contains(['\n', '\r', '\0']) {
            return Err(D::Error::custom("a text to look for is in one line"));
        }
        Ok(Self(text))
    }
}

/// A part of a text, from one place to before another, as the page counts them: in units of UTF-16.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Marked(pub usize, pub usize);

/// The files whose names fit, the best ones first.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FoundFiles {
    pub files: Vec<FoundFile>,
    /// Whether there can be more.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct FoundFile {
    #[ts(type = "string")]
    pub path: Way,
    /// What fits, in the path.
    pub marks: Vec<Marked>,
}

/// The lines that have a text in them, by their files and in the order of these.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FoundLines {
    pub lines: Vec<FoundLine>,
    /// Whether there can be more.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct FoundLine {
    #[ts(type = "string")]
    pub path: Way,
    /// The number of the line, from 1.
    pub line: usize,
    /// Where the text is in the line, the first time.
    pub at: Marked,
    /// The line without the blanks at its start, or the part of a long one around the text.
    pub text: String,
    /// Where the text is in `text`, each time.
    pub marks: Vec<Marked>,
}
