//! The files and folders of a codebase.

use serde::Deserialize;
use strander_core::code::files::{CodeFile, CodeFolder, FileText, Stamp};
use strander_core::foundation::values::{List, Way};
use strander_core::records::Records;
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::code::CodebaseOfProject;
use crate::commands::error::CommandError;
use crate::system::trash::Trash;

/// The folders of a codebase to list, by their ways.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeFolders {
    codebase: CodebaseOfProject,
    #[ts(type = "string[]")]
    folders: List<Way, 500>,
}

/// Files of a codebase that a text links to.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeFilePlaces {
    codebase: CodebaseOfProject,
    /// As the text has them, so one of them can be no way at all.
    #[ts(type = "string[]")]
    paths: List<String, 500>,
}

/// A file of a codebase to read, unless it still is as the page has it.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeFileRead {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
    /// The stamp of what the page has, or null when it has nothing.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    known: Option<Stamp>,
}

/// The new text of a file, and the stamp of the one it was typed on.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeFileChange {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
    #[ts(type = "string")]
    stamp: Stamp,
    #[ts(type = "string")]
    text: FileText,
}

/// A file or a folder to create in a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct NewCodeEntry {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
    is_folder: bool,
}

/// A file or a folder of a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeEntryPlace {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
}

/// Another name for a file or a folder of a codebase, which stays where it is.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeEntryName {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
    #[ts(type = "string")]
    name: Way,
}

/// What is in some folders of a codebase, without the ones that are gone.
#[tauri::command]
pub async fn list_code_folders(
    records: State<'_, Records>,
    args: Checked<CodeFolders>,
) -> Result<Vec<CodeFolder>, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.list(args.folders.as_slice().to_vec()).await?)
}

/// A file of a codebase, or nothing when it did not change.
#[tauri::command]
pub async fn read_code_file(
    records: State<'_, Records>,
    args: Checked<CodeFileRead>,
) -> Result<Option<CodeFile>, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.read(args.path, args.known).await?)
}

/// Writes a file of a codebase, and gives its new stamp.
#[tauri::command]
pub async fn write_code_file(
    records: State<'_, Records>,
    args: Checked<CodeFileChange>,
) -> Result<Stamp, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.write(args.path, args.stamp, args.text).await?)
}

/// Creates an empty file or a folder in a codebase, where nothing of that name is.
#[tauri::command]
pub async fn create_code_entry(
    records: State<'_, Records>,
    args: Checked<NewCodeEntry>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.create(args.path, args.is_folder).await?)
}

/// Renames a file or a folder of a codebase, where nothing of the new name is.
#[tauri::command]
pub async fn rename_code_entry(
    records: State<'_, Records>,
    args: Checked<CodeEntryName>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.rename(args.path, args.name).await?)
}

/// Moves a file or a folder of a codebase to the Trash.
#[tauri::command]
pub async fn delete_code_entry(
    records: State<'_, Records>,
    trash: State<'_, Trash>,
    args: Checked<CodeEntryPlace>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    let place = code.place_of_entry(args.path).await?;
    trash.take(place).await.map_err(|error| {
        log::warn!("A file of a codebase did not go to the Trash: {error}");
        CommandError::user("code.no-trash", "The system did not take it to the Trash.")
    })
}

/// Whether each of some files is there.
#[tauri::command]
pub async fn check_code_files(
    records: State<'_, Records>,
    args: Checked<CodeFilePlaces>,
) -> Result<Vec<bool>, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.are_there(args.paths.into()).await?)
}
