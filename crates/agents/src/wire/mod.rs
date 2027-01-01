//! What the helper of an app and the open Strander say to each other: one JSON object on each line.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

/// Raised when what is said here changes its meaning. The two are always from one build, but an app that was started
/// before Strander was updated still runs the helper of the old one.
pub const VERSION: u32 = 2;

/// The most bytes of a line. The longest text of an item is well below.
pub const LONGEST: usize = 2_000_000;

/// Where the open Strander listens, beside the records of the person.
pub fn socket(data_folder: &Path) -> PathBuf {
    data_folder.join("agents.sock")
}

/// What the helper says.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "say", rename_all = "lowercase", deny_unknown_fields)]
pub enum FromHelper {
    /// The first line.
    Hello {
        version: u32,
        /// The name of the app, as it gives it. Nobody can check it.
        app: String,
        /// For how many seconds the app waits for an answer.
        patience: u32,
    },
    Call {
        id: u64,
        action: String,
        arguments: Map<String, Value>,
    },
    /// What to tell the AI at its start of the project that it works for. Nobody is asked for it: an app that the person has
    /// not allowed gets nothing.
    Begin { id: u64, folder: PathBuf },
    /// The app waits for a call no longer.
    Cancel { id: u64 },
}

/// What Strander answers to a call.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct FromStrander {
    pub id: u64,
    pub is_done: bool,
    /// What the action gives, or why it did nothing, for the AI to read.
    pub text: String,
    /// What the person asks of every AI that works there, when this one has to know it now. It stands apart from the text, in
    /// which anybody can have written.
    pub instructions: Option<String>,
}

/// The answer to [`FromHelper::Begin`], as the text of [`FromStrander`].
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Beginning {
    /// Which project the folder belongs to, if any.
    pub place: String,
    /// What the person asks of every AI that works for it.
    pub instructions: Option<String>,
    /// The overview of that project, when there is just one.
    pub overview: Option<String>,
}
