//! The ordinary folders that are linked to a project. The page names one by its id, and what is in it by its way within it. The
//! commands of [`codebase::files`](super::codebase::files) read and change the files of both.

pub(in crate::commands) mod files;
pub(in crate::commands) mod moving;

use serde::{Deserialize, Serialize};
use strander_core::code::files::Code;
use strander_core::foundation::values::Id;
use strander_core::records::{Codebase, LinkedFolder, Records};
use tauri::State;
use ts_rs::TS;

use super::codebase::{self, CodebaseOfProject};
use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::system::dialogs::FolderChoice;

/// The project whose linked folders to list.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct LinkedFoldersOfProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
}

/// A linked folder of a project. The page makes the id of a new one.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct LinkedFolderOfProject {
    #[ts(type = "string")]
    workspace_id: Id,
    #[ts(type = "string")]
    project_id: Id,
    #[ts(type = "string")]
    id: Id,
}

impl LinkedFoldersOfProject {
    /// The files of the linked folder `id` of it.
    async fn code(&self, records: &Records, id: Id) -> Result<Code, CommandError> {
        let linked = records
            .read_linked_folder(self.workspace_id, self.project_id, id)
            .await?;
        Ok(Code::new(linked.folder.as_path()))
    }
}

impl LinkedFolderOfProject {
    /// The files of it.
    async fn code(&self, records: &Records) -> Result<Code, CommandError> {
        let project = LinkedFoldersOfProject {
            workspace_id: self.workspace_id,
            project_id: self.project_id,
        };
        project.code(records, self.id).await
    }

    /// Fails when there is no such project.
    async fn check_project(&self, records: &Records) -> Result<(), CommandError> {
        records
            .list_linked_folders(self.workspace_id, self.project_id)
            .await?;
        Ok(())
    }
}

/// What became of the folder that the person chose.
#[derive(Debug, Serialize, TS)]
#[serde(tag = "is", rename_all = "kebab-case")]
#[ts(export)]
pub enum ChosenFolder {
    /// It is linked.
    Linked { folder: LinkedFolder },
    /// It has Git in it, so the person says first what to link it as.
    HasGit { name: String },
}

/// Every linked folder of a project.
#[tauri::command]
pub async fn list_linked_folders(
    records: State<'_, Records>,
    args: Checked<LinkedFoldersOfProject>,
) -> Result<Vec<LinkedFolder>, CommandError> {
    let Checked(args) = args;
    Ok(records
        .list_linked_folders(args.workspace_id, args.project_id)
        .await?)
}

/// Lets the person choose a folder and links it, or gives nothing when they choose none. One with Git is held here until
/// they say what to link it as: the page learns its name alone.
#[tauri::command]
pub async fn link_folder(
    records: State<'_, Records>,
    choice: State<'_, FolderChoice>,
    args: Checked<LinkedFolderOfProject>,
) -> Result<Option<ChosenFolder>, CommandError> {
    let Checked(args) = args;
    // Refused before the person chooses in vain.
    args.check_project(&records).await?;
    let Some(folder) = choice.choose().await? else {
        return Ok(None);
    };
    if folder.has_git() {
        let name = folder.as_path().file_name().unwrap_or_default();
        let name = name.to_string_lossy().into_owned();
        choice.hold(args.id, folder);
        return Ok(Some(ChosenFolder::HasGit { name }));
    }
    let folder = records
        .link_folder(args.workspace_id, args.project_id, args.id, folder)
        .await?;
    Ok(Some(ChosenFolder::Linked { folder }))
}

fn not_chosen() -> CommandError {
    CommandError::user("linked-folder.not-chosen", "No folder was chosen for it.")
}

/// Links the folder with Git that the person chose for this id as an ordinary folder.
#[tauri::command]
pub async fn link_chosen_folder(
    records: State<'_, Records>,
    choice: State<'_, FolderChoice>,
    args: Checked<LinkedFolderOfProject>,
) -> Result<LinkedFolder, CommandError> {
    let Checked(args) = args;
    args.check_project(&records).await?;
    let folder = choice.held(args.id).ok_or_else(not_chosen)?;
    Ok(records
        .link_folder(args.workspace_id, args.project_id, args.id, folder)
        .await?)
}

/// Links the same folder as a codebase.
#[tauri::command]
pub async fn link_chosen_codebase(
    records: State<'_, Records>,
    choice: State<'_, FolderChoice>,
    args: Checked<LinkedFolderOfProject>,
) -> Result<Codebase, CommandError> {
    let Checked(args) = args;
    args.check_project(&records).await?;
    let folder = choice.held(args.id).ok_or_else(not_chosen)?;
    let to = CodebaseOfProject {
        workspace_id: args.workspace_id,
        project_id: args.project_id,
        id: args.id,
    };
    codebase::link(&records, &to, folder).await
}

/// Takes a linked folder out of its project. The folder itself stays as it is.
#[tauri::command]
pub async fn unlink_folder(
    records: State<'_, Records>,
    args: Checked<LinkedFolderOfProject>,
) -> Result<(), CommandError> {
    let Checked(args) = args;
    Ok(records
        .unlink_folder(args.workspace_id, args.project_id, args.id)
        .await?)
}
