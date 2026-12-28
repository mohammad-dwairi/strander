//! The reminders, which are in Personal alone.

mod operations;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Day, DayTime, Id, Line};
pub(in crate::records) use store::{delete, find, insert, save};

/// The most reminders a workspace has, with the ones that are done.
pub const MOST_REMINDERS: usize = 500;

/// Something the person does not want to forget, as it is kept and as the page gets it. It belongs to the workspace
/// itself and to no project.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Reminder {
    #[ts(type = "string")]
    pub id: Id,
    /// Counts the changes, from 1. A change names the revision it was made on.
    pub revision: u32,
    pub details: ReminderDetails,
    /// When it was done, or nothing while it is not.
    #[serde(with = "time::serde::rfc3339::option")]
    #[ts(type = "string | null")]
    pub done_at: Option<OffsetDateTime>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}

/// What a person says about a reminder.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct ReminderDetails {
    #[ts(type = "string")]
    pub text: Line<300>,
    /// The day it is for, such as `2027-01-11`.
    #[ts(type = "string")]
    pub day: Day,
    /// The time of that day, such as `09:30`, or nothing when any will do. One from before there were times has none.
    #[serde(default)]
    #[ts(type = "string | null")]
    pub time: Option<DayTime>,
}
