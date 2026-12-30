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
    /// The sprint that runs in it.
    pub running: Option<Sprint>,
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
