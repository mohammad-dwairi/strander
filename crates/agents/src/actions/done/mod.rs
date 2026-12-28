//! What an action did.

use serde_json::Value;
use strander_core::foundation::values::Id;
use time::OffsetDateTime;
use time::format_description::well_known::Rfc3339;

use super::places::WorkPlace;

/// What an action gives back.
#[derive(Debug)]
pub(crate) struct Done {
    pub(crate) value: Value,
    /// What it changed.
    pub(crate) about: Option<WorkPlace>,
    /// Whether it changed anything. What it changed can be gone after it.
    pub(crate) is_change: bool,
    /// The tickets that are done by it, which nobody has to hold any more.
    pub(crate) finished: Vec<Id>,
}

impl Done {
    pub(in crate::actions) fn read(value: Value) -> Self {
        Self {
            value,
            about: None,
            is_change: false,
            finished: Vec::new(),
        }
    }

    pub(in crate::actions) fn at(value: Value, about: WorkPlace) -> Self {
        Self {
            value,
            about: Some(about),
            is_change: true,
            finished: Vec::new(),
        }
    }

    pub(in crate::actions) fn gone(value: Value) -> Self {
        Self {
            value,
            about: None,
            is_change: true,
            finished: Vec::new(),
        }
    }
}

pub(super) fn moment(at: OffsetDateTime) -> String {
    at.format(&Rfc3339).unwrap_or_default()
}
