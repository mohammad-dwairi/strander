//! What is moved and copied in the linked folders, and from one of them to another.

use serde::Deserialize;
use strander_core::code::files::{Code, CopyName, Moved};
use strander_core::foundation::values::{Id, Way};
use strander_core::records::Records;
use tauri::State;
use ts_rs::TS;

use super::LinkedFoldersOfProject;
use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::system::trash::Trash;

/// A file or a folder of a linked folder, and the folder that it goes into, of the same one or of another one of the project.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct LinkedEntryTo {
    project: LinkedFoldersOfProject,
    #[ts(type = "string")]
    from: Id,
    #[ts(type = "string")]
    path: Way,
    #[ts(type = "string")]
    to: Id,
    /// The way of the folder, which is empty for the linked folder itself.
    #[ts(type = "string")]
    into: Way,
}

impl LinkedEntryTo {
    async fn folders(&self, records: &Records) -> Result<(Code, Code), CommandError> {
        let from = self.project.code(records, self.from).await?;
        Ok((from, self.project.code(records, self.to).await?))
    }
}

/// Moves a file or a folder, where nothing has its name, and gives its way there.
#[tauri::command]
pub async fn move_linked_entry(
    records: State<'_, Records>,
    trash: State<'_, Trash>,
    args: Checked<LinkedEntryTo>,
) -> Result<Way, CommandError> {
    let Checked(args) = args;
    let (from, to) = args.folders(&records).await?;
    let LinkedEntryTo { path, into, .. } = args;
    if let Moved::To(way) = from.move_to(path.clone(), &to, into.clone()).await? {
        return Ok(way);
    }
    let way = (from.copy_to(path.clone(), &to, into, CopyName::Same)).await?;
    // Nothing is deleted for good, so what was copied to the other disk can still be put back.
    let left = from.place_of_entry(path).await?;
    trash.take(left).await.map_err(|error| {
        log::warn!("What was moved to another disk did not go to the Trash: {error}");
        CommandError::user(
            "code.copied-alone",
            "It was copied, and the system did not take the first one to the Trash.",
        )
    })?;
    Ok(way)
}

/// Copies a file or a folder, under another name where its own is taken, and gives the way of the copy.
#[tauri::command]
pub async fn copy_linked_entry(
    records: State<'_, Records>,
    args: Checked<LinkedEntryTo>,
) -> Result<Way, CommandError> {
    let Checked(args) = args;
    let (from, to) = args.folders(&records).await?;
    Ok(from
        .copy_to(args.path, &to, args.into, CopyName::Free)
        .await?)
}
