use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Which state of a file a line is in: the one before the pull request, or the one after it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum DiffSide {
    Before,
    After,
}
