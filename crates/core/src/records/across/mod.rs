//! What is done with records of several kinds at once. It asks the folder of each kind to write, and only reads what is in
//! others.

mod activity;
mod deleting;
pub(super) mod importing;
mod moving;
mod search;
mod undo;

pub use activity::{Activity, ActivityOfPlace, ChangedText, Did, TakenBack, TextStates};
pub use moving::Destination;
pub use search::{Found, FoundGroup, FoundKind, FoundRecord, FoundRecords, FoundWhat, Whereabouts};
