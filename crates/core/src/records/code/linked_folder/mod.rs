//! The ordinary folders of this Mac that are linked to each project, whatever is in them. Nothing in one is a record of
//! Strander's: `code/files` reads and changes the files, and no Git is run there.

mod operations;
mod store;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::Id;
use crate::records::code::folder_on_mac::FolderOnMac;
pub(in crate::records) use store::{find, remove, remove_all_of};

/// The most linked folders that a project has.
pub const MOST_LINKED_FOLDERS: usize = 50;

/// An ordinary folder on this Mac that a person linked to a project.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkedFolder {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub folder: FolderOnMac,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
}
