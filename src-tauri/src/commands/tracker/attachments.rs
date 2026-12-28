//! The files that are attached to tickets. The page names one by its id. Which files the person chooses, and where a copy
//! goes, they say in a dialog of the system, and the page learns neither path.

use std::path::Path;

use serde::{Deserialize, Serialize};
use strander_core::foundation::local_files::name_of;
use strander_core::foundation::values::Id;
use strander_core::records::{RecordError, Records, Ticket, TrackerAt};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::system::dialogs::{Files, Wanted};
use crate::system::open::FileOpener;

/// The ticket that files are attached to.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewAttachments {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
}

/// An attached file.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct OneAttachment {
    tracker: TrackerAt,
    #[ts(type = "string")]
    ticket_id: Id,
    #[ts(type = "string")]
    id: Id,
}

/// A ticket with what was attached to it, and the files that could not be.
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct AttachedFiles {
    ticket: Ticket,
    refused: Vec<RefusedFile>,
}

/// A file that could not be attached, and why.
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct RefusedFile {
    name: String,
    error: CommandError,
}

/// Lets the person choose files and attaches a copy of each, or gives nothing when they choose none. One that cannot be
/// attached keeps none of the others out.
#[tauri::command]
pub async fn attach_files(
    records: State<'_, Records>,
    files: State<'_, Files>,
    args: Checked<NewAttachments>,
) -> Result<Option<AttachedFiles>, CommandError> {
    let Checked(args) = args;
    // Refused before the person chooses in vain.
    let mut ticket = records.read_ticket(args.tracker, args.ticket_id).await?;
    let mut refused = vec![];
    let chosen = files.choose(Wanted::Attachments).await;
    if chosen.is_empty() {
        return Ok(None);
    }
    for file in chosen {
        let name = told_name(&file);
        match (records.attach_file(args.tracker, args.ticket_id, Id::new(), file)).await {
            Ok(after) => ticket = after,
            Err(error) => {
                let is_full = error == RecordError::TooManyAttachments;
                let error = error.into();
                refused.push(RefusedFile { name, error });
                if is_full {
                    break;
                }
            }
        }
    }
    Ok(Some(AttachedFiles { ticket, refused }))
}

fn told_name(file: &Path) -> String {
    name_of(file).map_or_else(String::new, |name| name.as_str().to_owned())
}

/// Opens an attached file in the app that the person has for its kind.
#[tauri::command]
pub async fn open_attachment(
    records: State<'_, Records>,
    app: State<'_, FileOpener>,
    args: Checked<OneAttachment>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let file = records
        .lend_attachment(args.tracker, args.ticket_id, args.id)
        .await?;
    match app.open(file).await {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::user(
            "attachment.no-app",
            "No app opened the file.",
        )),
        Err(error) => Err(CommandError::internal(error)),
    }
}

/// Lets the person choose where a copy of an attached file goes, and says whether they did.
#[tauri::command]
pub async fn save_attachment(
    records: State<'_, Records>,
    files: State<'_, Files>,
    args: Checked<OneAttachment>,
) -> Result<bool, CommandError> {
    let Checked(args) = args;
    let ticket = records.read_ticket(args.tracker, args.ticket_id).await?;
    let attachment = (ticket.attachments.into_iter())
        .find(|attachment| attachment.id == args.id)
        .ok_or(RecordError::AttachmentNotFound)?;
    let name = attachment.name.as_str().to_owned();
    let Some(to) = files.choose_place(name).await else {
        return Ok(false);
    };
    records
        .save_attachment(args.tracker, args.ticket_id, args.id, to)
        .await?;
    Ok(true)
}

/// Deletes an attached file for good.
#[tauri::command]
pub async fn delete_attachment(
    records: State<'_, Records>,
    args: Checked<OneAttachment>,
) -> Result<Ticket, CommandError> {
    let Checked(args) = args;
    Ok(records
        .delete_attachment(args.tracker, args.ticket_id, args.id)
        .await?)
}
