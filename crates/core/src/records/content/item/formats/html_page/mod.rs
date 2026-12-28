//! What a page of HTML is made of, and how a file becomes one.

mod from_file;

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use crate::foundation::values::Text;

/// A page of HTML, for what Markdown cannot say, which an AI app made or the person brought in. It is one file with its styles, and what runs in it is
/// nothing: see [`crate::html_pages`].
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Page {
    #[ts(type = "string")]
    pub html: Text<{ Page::MOST }>,
}

impl Page {
    /// The most that one can have, in UTF-16 code units.
    pub const MOST: usize = 300_000;
}
