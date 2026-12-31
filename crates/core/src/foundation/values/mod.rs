//! Values that hold a rule of their own. Each refuses what breaks its rule while it is read, whether the page sent it or
//! a file holds it, so no other code checks it again.

mod commit_id;
mod day;
mod diff_side;
mod github_repository;
mod id;
mod list;
mod text;
mod way;
mod web_address;
mod whole;

pub use commit_id::CommitId;
pub use day::{Day, DayTime};
pub use diff_side::DiffSide;
pub use github_repository::GitHubRepository;
pub use id::Id;
pub use list::List;
pub use text::{Line, Text};
pub(crate) use text::{one_line, start_of, turns_direction};
pub use way::Way;
pub(crate) use way::is_of_git;
pub use web_address::WebAddress;
pub use whole::Whole;
