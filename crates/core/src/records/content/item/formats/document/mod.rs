//! What a document is made of: one text, and how it is presented.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::look::Look;
use crate::foundation::values::Text;

/// A document.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Document {
    #[ts(type = "string")]
    pub text: Text<50_000>,
    /// A document that was written before it could be presented says nothing of it.
    #[serde(default)]
    pub screens: Screens,
    #[serde(default, skip_serializing_if = "Look::is_default")]
    #[ts(optional, as = "Option<Look>")]
    pub look: Look,
}

/// Where a new screen starts when a document is presented. One also starts at each `<!-- pagebreak -->` in the text.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum Screens {
    /// At the large headings: those of the first and the second level.
    #[default]
    Headings,
    /// At every heading.
    AllHeadings,
    /// At no heading.
    Breaks,
}
