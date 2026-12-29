//! How the work in a workspace goes, in numbers: what was done on each day, how far its projects are, the sprints that run
//! and what is late. All of it is counted from what is there and from the record of changes, and nothing of it is kept.

mod operations;
mod store;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Day, Id, Line};
use crate::records::tracker::sprint::SprintDays;
use crate::records::tracker::ticket::TicketKind;

/// The days that can be asked for at once. The changes are kept for 90, so the first of 13 weeks can be a part of a day.
pub const MOST_DAYS: usize = 91;

/// How many tickets that are late are named.
const MOST_LATE: usize = 5;

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Pulse {
    /// One for each day that was asked for, in the same order.
    pub days: Vec<DayOfWork>,
    /// The projects that have tickets.
    pub projects: Vec<ProjectProgress>,
    /// The sprints that run and have their days, the oldest first.
    pub sprints: Vec<RunningSprint>,
    /// The tickets that are not done although their day is over or is today, the oldest day first, and at most a few.
    pub late: Vec<LateTicket>,
}

/// What was done on a day.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct DayOfWork {
    pub changes: Count,
    /// The stories, tasks and bugs that were put among what is done, and still are.
    pub finished: Count,
}

/// How many of something are of the person, and how many of AI apps.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Count {
    pub person: u32,
    pub apps: u32,
}

/// How far a project is, over all of its trackers, without the epics and the subtasks.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ProjectProgress {
    #[ts(type = "string")]
    pub project_id: Id,
    pub tickets: u32,
    pub done: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RunningSprint {
    #[ts(type = "string")]
    pub project_id: Id,
    #[ts(type = "string")]
    pub tracker_id: Id,
    #[serde(rename = "number")]
    pub sprint_number: u32,
    pub days: SprintDays,
    /// How many stories, tasks and bugs are in it.
    pub tickets: u32,
    /// When each one that is done was finished, or nothing where that is not known any more.
    pub finished: Vec<Finished>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct Finished {
    #[serde(with = "time::serde::rfc3339::option")]
    #[ts(type = "string | null")]
    pub at: Option<OffsetDateTime>,
}

#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LateTicket {
    #[ts(type = "string")]
    pub project_id: Id,
    #[ts(type = "string")]
    pub tracker_id: Id,
    #[ts(type = "string")]
    pub id: Id,
    pub kind: TicketKind,
    /// As in `PAY-12`.
    pub name: String,
    #[ts(type = "string")]
    pub title: Line<200>,
    #[ts(type = "string")]
    pub due: Day,
}
