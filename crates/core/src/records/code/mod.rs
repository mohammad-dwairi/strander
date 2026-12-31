//! What Strander keeps about code. The code itself stays where it is, and what is done with it is in [`crate::code`].

pub(super) mod codebase;
mod folder_on_mac;
pub(super) mod linked_folder;
pub(super) mod review;

pub use codebase::{Codebase, MOST_CODEBASES};
pub use folder_on_mac::FolderOnMac;
pub use linked_folder::{LinkedFolder, MOST_LINKED_FOLDERS};
pub use review::{DiffSide, MOST_REVIEW_COMMENTS, Review, ReviewAt, ReviewComment, ReviewSpot};
