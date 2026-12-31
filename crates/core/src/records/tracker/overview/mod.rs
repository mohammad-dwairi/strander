//! A tracker as a whole, for its board, and the list of them.

mod operations;
mod store;

use serde::Serialize;
use ts_rs::TS;

use super::board::Tracker;
use super::sprint::Sprint;
use super::ticket::TicketSummary;

/// A tracker as a list has it.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct TrackerSummary {
    pub tracker: Tracker,
    /// How many of its tickets are not done, without the epics and the subtasks.
    pub open: u32,
    /// The sprint that runs in it, or nothing while it uses no sprints.
    pub running: Option<Sprint>,
    pub progress: TrackerProgress,
}

/// How far the running sprint of a tracker is, or without one the whole tracker. It counts no epics and no subtasks.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct TrackerProgress {
    pub tickets: u32,
    pub under_way: u32,
    pub done: u32,
}

/// A tracker with all that its board and its backlog show.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct Board {
    pub tracker: Tracker,
    /// The oldest first.
    pub sprints: Vec<Sprint>,
    /// In the order of the person, which is one for the whole tracker.
    pub tickets: Vec<TicketSummary>,
}
