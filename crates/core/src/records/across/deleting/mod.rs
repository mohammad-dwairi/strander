//! What it takes to delete something that others hold on to: they let go of it first, each in its own tables, and what the
//! changes say of it is forgotten.

mod item;
mod operations;
mod project;
mod store;
mod tracker;

pub(super) use item::delete as delete_item;
pub(super) use project::delete as delete_project;
pub(super) use tracker::delete as delete_tracker;
