//! What a page of HTML becomes when it is drawn: one file that has everything in it and reaches nothing. An AI app wrote it,
//! so whoever serves it sends [`POLICY`] and [`HEADERS`] with it, and draws it in a frame that is sealed as well.

mod copy;
mod look;
mod seal;
mod words;

pub use copy::{document, file_name, pages_in, saved};
pub use look::Look;
pub use seal::{HEADERS, POLICY, RUNNING_POLICY, running, whole};
pub use words::words;
