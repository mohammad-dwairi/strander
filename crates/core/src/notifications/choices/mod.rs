//! What the person wants to be told of.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// What the person wants to be told of on this Mac.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct NoticeChoices {
    /// A reminder, once it is due.
    pub reminders: bool,
    /// An AI app that waits for them while they are in another app.
    pub agents: bool,
}

impl Default for NoticeChoices {
    fn default() -> Self {
        Self {
            reminders: true,
            agents: true,
        }
    }
}
