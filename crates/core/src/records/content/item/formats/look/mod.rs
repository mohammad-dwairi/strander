//! How a text looks, for as much of it as the person chose.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// How a plan, a document or a scratch looks, for as much of it as the person chose for this one. What is not there is as
/// they have it on their Mac for all of them.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Look {
    /// Whether it has the grain of smooth paper.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub texture: Option<bool>,
    /// Whether it has a cable at its side, with a strand to each thing that it shows.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub cable: Option<bool>,
    /// How wide it is.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(optional)]
    pub width: Option<Width>,
}

/// How wide a plan, a document or a scratch is, where its place has the room.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum Width {
    /// As wide as lines are read well.
    Normal,
    /// With more room for tables and for what it shows.
    Wide,
    /// All of its place.
    Full,
}

impl Look {
    pub(super) fn is_default(&self) -> bool {
        *self == Self::default()
    }
}
