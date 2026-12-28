//! The commits: the list of them, what one changed, and the making of a new one.

mod commit;
mod reading;
mod writing;

pub(super) use commit::line;
pub use commit::{Commit, CommitLabel, LabelKind};
pub(super) use reading::log_of;
pub use reading::{CommitRead, Commits};
pub use writing::Message;
