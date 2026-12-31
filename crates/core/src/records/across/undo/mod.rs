//! Takes back what one operation did. Only the parts that it changed go back, and only while they still are as it left them, so
//! that nothing which was written since is ever lost. Each folder here has the records of the folder of the same name in
//! `records`, and asks these to write.

mod check;
mod code;
mod content;
mod home;
mod operations;
mod parts;
mod places;
mod question;
mod store;
mod tracker;

use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Writing;
use crate::records::database::changes::{Kept, Operation};
use crate::records::places::place::Place;
pub(super) use check::check_creation;
pub(super) use parts::{changed_parts, item_details, parts_of_item, parts_of_ticket};

/// A change that is taken back.
struct Undoing<'u> {
    transaction: &'u Writing<'u>,
    /// The one that does it, which is a change of its own.
    operation: &'u Operation<'u>,
    at: Place,
    change: &'u Kept,
}

impl Undoing<'_> {
    /// The record that was changed.
    fn id(&self) -> Result<Id, RecordError> {
        self.change.id.ok_or(RecordError::ChangeStays)
    }
}
