//! The folders of a project or of a workspace itself, and the order by name that a person can give to what is in one.

mod operations;
mod sorting;
mod store;

use serde::{Deserialize, Serialize};
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{Id, Line};
pub(in crate::records) use sorting::deal_out;
pub(in crate::records) use store::{
    check, check_name, delete, find, folders, insert, put_folder, remove_all_of, rename, reorder,
};

/// The most folders a project has.
pub const MOST_FOLDERS: usize = 200;

/// A folder that a person made to group the items of a project, or of a workspace itself. It says nothing about what is
/// in it: each item and each folder names the one that it is in.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct Folder {
    #[ts(type = "string")]
    pub id: Id,
    /// The folder it is in, or nothing at the top level.
    #[ts(type = "string | null")]
    pub parent_id: Option<Id>,
    /// Where it stands among what is beside it, folders and items alike: the lowest comes first. It counts nothing.
    #[serde(default)]
    pub place: u32,
    /// Counts the changes of the name, from 1. A change names the revision it was made on.
    pub revision: u32,
    #[ts(type = "string")]
    pub name: Line<80>,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
}
