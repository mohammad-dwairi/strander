//! What a scratch is made of: one text.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

use super::look::Look;
use crate::foundation::values::Text;

/// A text that is written down in a hurry, and thrown away as easily.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Scratch {
    #[ts(type = "string")]
    pub text: Text<50_000>,
    #[serde(default, skip_serializing_if = "Look::is_default")]
    #[ts(optional, as = "Option<Look>")]
    pub look: Look,
}
