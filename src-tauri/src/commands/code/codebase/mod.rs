//! The folders with code that are linked to a project. The page names a codebase by its id and a file by its way within it: which
//! folder that is, only the core and the person know.

pub(in crate::commands) mod files;
pub(in crate::commands) mod open_with;
pub(in crate::commands) mod search;

use serde::Deserialize;
use strander_core::code::files::Code;
use strander_core::foundation::values::Id;
use strander_core::records::{Codebase, Records};
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::system::dialogs::FolderChoice;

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
    pub(in crate::commands) workspace_id: Id,
    #[ts(type = "string")]
    pub(in crate::commands) project_id: Id,
    #[ts(type = "string")]
    pub(in crate::commands) id: Id,
}

/// Whether Strander may read the worktrees of a codebase.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct WorktreeAccess {
    codebase: CodebaseOfProject,
    is_allowed: bool,
}

impl CodebaseOfProject {
    pub(in crate::commands) async fn find(
        &self,
        records: &Records,
    ) -> Result<Codebase, CommandError> {
        Ok(records
            .read_codebase(self.workspace_id, self.project_id, self.id)
            .await?)
    }

    /// The files of the codebase, or of the linked folder that has this id: with files, both do the same.
    async fn code(&self, records: &Records) -> Result<Code, CommandError> {
        let folder = records
            .read_folder_on_mac(self.workspace_id, self.project_id, self.id)
            .await?;
        Ok(Code::new(folder.as_path()))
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
