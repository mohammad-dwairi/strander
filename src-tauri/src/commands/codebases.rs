//! The folders with code that are linked to a project, and the files in them. The page names a codebase by its id and a
//! file by its way within it: which folder that is, only the core and the person know.

use serde::Deserialize;
use strander_core::code::{
    Code, CodeFile, CodeFolder, FileText, FoundFiles, FoundLines, Sought, Stamp, Way,
};
use strander_core::records::{Codebase, Records};
use strander_core::values::{Id, Line, List};
use tauri::State;
use ts_rs::TS;

use super::arguments::{Checked, NoArguments};
use super::error::CommandError;
use crate::apps::{Apps, InstalledApp};
use crate::folder_choice::FolderChoice;
use crate::trash::Trash;

/// The project whose codebases to list.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CodebasesOfProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
}

/// A codebase of a project. The page makes the id of a new one.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CodebaseOfProject {
    #[ts(type = "string")]
    pub(super) workspace_id: Id,
    #[ts(type = "string")]
    pub(super) project_id: Id,
    #[ts(type = "string")]
    pub(super) id: Id,
}

/// Whether Strander may read the worktrees of a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct WorktreeAccess {
    codebase: CodebaseOfProject,
    is_allowed: bool,
}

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

/// What to look for in a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeSearch {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    sought: Sought,
}

impl CodebaseOfProject {
    pub(super) async fn find(&self, records: &Records) -> Result<Codebase, CommandError> {
        Ok(records
            .read_codebase(self.workspace_id, self.project_id, self.id)
            .await?)
    }

    async fn code(&self, records: &Records) -> Result<Code, CommandError> {
        Ok(Code::new(self.find(records).await?.folder.as_path()))
    }
}

/// Every codebase of a project.
#[tauri::command]
pub async fn list_codebases(
    records: State<'_, Records>,
    args: Checked<CodebasesOfProject>,
) -> Result<Vec<Codebase>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_codebases(args.workspace_id, args.project_id)
        .await?)
}

/// Lets the person choose a folder and links it, or gives nothing when they choose none.
#[tauri::command]
pub async fn link_codebase(
    records: State<'_, Records>,
    choice: State<'_, FolderChoice>,
    args: Checked<CodebaseOfProject>,
) -> Result<Option<Codebase>, CommandError> {
    let Checked(args) = args;
    // Refused before the person chooses in vain.
    records
        .list_codebases(args.workspace_id, args.project_id)
        .await?;
    let Some(folder) = choice.choose().await? else {
        return Ok(None);
    };
    let linked = records
        .link_codebase(args.workspace_id, args.project_id, args.id, folder)
        .await?;
    Ok(Some(linked))
}

/// Lets Strander read the worktrees of a codebase, or not any more.
#[tauri::command]
pub async fn allow_worktrees(
    records: State<'_, Records>,
    args: Checked<WorktreeAccess>,
) -> Result<Codebase, CommandError> {
    let Checked(WorktreeAccess {
        codebase,
        is_allowed,
    }) = args;
    let (workspace, project) = (codebase.workspace_id, codebase.project_id);
    Ok(records
        .allow_worktrees(workspace, project, codebase.id, is_allowed)
        .await?)
}

/// Takes a codebase out of its project. The folder stays as it is.
#[tauri::command]
pub async fn unlink_codebase(
    records: State<'_, Records>,
    args: Checked<CodebaseOfProject>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .unlink_codebase(args.workspace_id, args.project_id, args.id)
        .await?)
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

/// The files of a codebase whose names fit.
#[tauri::command]
pub async fn find_code_files(
    records: State<'_, Records>,
    args: Checked<CodeSearch>,
) -> Result<FoundFiles, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.find_files(args.sought).await?)
}

/// The lines of the files of a codebase that have a text in them.
#[tauri::command]
pub async fn find_code_lines(
    records: State<'_, Records>,
    args: Checked<CodeSearch>,
) -> Result<FoundLines, CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    Ok(code.find_lines(args.sought).await?)
}

/// A file of a codebase, where the person is in it, and the app to go on in.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct CodeFileForApp {
    codebase: CodebaseOfProject,
    #[ts(type = "string")]
    path: Way,
    /// The number of the line, from 1.
    line: u32,
    /// The identifier of the app.
    #[ts(type = "string")]
    app: Line<200>,
}

/// The apps in which a file of a codebase can be opened.
#[tauri::command]
pub async fn list_apps(
    apps: State<'_, Apps>,
    args: Checked<NoArguments>,
) -> Result<Vec<InstalledApp>, CommandError> {
    let Checked(NoArguments {}) = args;
    apps.list().await.map_err(CommandError::internal)
}

/// Opens a file of a codebase in one of these apps.
#[tauri::command]
pub async fn open_code_file(
    records: State<'_, Records>,
    apps: State<'_, Apps>,
    args: Checked<CodeFileForApp>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    let code = args.codebase.code(&records).await?;
    let file = code.place_of(args.path).await?;
    match apps.open(args.app.as_str(), file, args.line).await {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::user(
            "code.no-app",
            "The app did not open the file.",
        )),
        Err(error) => Err(CommandError::internal(error)),
    }
}
