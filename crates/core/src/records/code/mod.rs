//! What Strander keeps about code. The code itself stays where it is, and what is done with it is in [`crate::code`].

pub(super) mod codebase;
pub(super) mod review;

pub use codebase::{Codebase, CodebaseFolder, MOST_CODEBASES};
pub use review::{DiffSide, MOST_REVIEW_COMMENTS, Review, ReviewAt, ReviewComment, ReviewSpot};
