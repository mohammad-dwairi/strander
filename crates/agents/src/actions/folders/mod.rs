//! The folders, and where folders and items stand.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{ActivityOfPlace, Folder, RecordError, Records};

use super::done::Done;
use super::given::line;
use super::places::{self, Place, WorkPlace};
use super::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateFolder {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the folder that it goes into. Without it, it is at the top level.
    #[serde(default)]
    pub(super) in_folder: Option<String>,
    /// Its name, in one line of at most 80 characters, which no other folder beside it has.
    pub(super) name: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct RenameFolder {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the folder.
    pub(super) folder: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    pub(super) name: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct SortFolder {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the folder. Without it, the top level is sorted.
    #[serde(default)]
    pub(super) folder: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct Move {
    /// The id of the project.
    #[serde(default)]
    pub(super) project: Option<String>,
    /// The id of a workspace instead, for what is in no project of it.
    #[serde(default)]
    pub(super) workspace: Option<String>,
    /// The id of the item or the folder to move, which is there already.
    pub(super) id: String,
    /// The id of the folder that it goes into. Without it, it goes to the top level.
    #[serde(default)]
    pub(super) into_folder: Option<String>,
    /// The id of the item or the folder there that it goes right before. Without it, it goes to the end.
    #[serde(default)]
    pub(super) before: Option<String>,
}

pub(super) async fn create(records: &Records, takes: CreateFolder) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let parent = places::optional("in_folder", takes.in_folder.as_deref())?;
    let name = line("name", &takes.name)?;
    let folder = records
        .create_folder(at.workspace, at.project, Id::new(), parent, name)
        .await?;
    Ok(saved(at, &folder))
}

pub(super) async fn rename(records: &Records, takes: RenameFolder) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = places::id("folder", &takes.folder)?;
    let name = line("name", &takes.name)?;
    let folder = records
        .change_folder(at.workspace, at.project, id, takes.revision, name)
        .await?;
    Ok(saved(at, &folder))
}

pub(super) async fn sort(records: &Records, takes: SortFolder) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = places::optional("folder", takes.folder.as_deref())?;
    records.sort_folder(at.workspace, at.project, id).await?;
    let place = match id {
        Some(id) => folder_place(records, at, id).await?,
        None => top_of(records, at).await?,
    };
    Ok(Done::at(json!({ "sorted": true }), place))
}

pub(super) async fn move_record(records: &Records, takes: Move) -> Result<Done, Refusal> {
    let at = places::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = places::id("id", &takes.id)?;
    let folder = places::optional("into_folder", takes.into_folder.as_deref())?;
    let before = places::optional("before", takes.before.as_deref())?;
    let folders = records.list_folders(at.workspace, at.project).await?;
    let items = records.list_items(at.workspace, at.project).await?;
    // The core puts it at the end when what it is to stand before is not there, and an app is told instead.
    if let Some(before) = before {
        let is_there = (folders.iter()).any(|one| one.id == before && one.parent_id == folder)
            || (items.iter()).any(|one| one.id == before && one.folder_id == folder);
        if !is_there || before == id {
            return Err(Refusal::new(
                "`before` has to be something else that is in `into_folder`, or at the top level without one.",
            ));
        }
    }
    let about = if let Some(moved) = folders.iter().find(|one| one.id == id) {
        records
            .move_folder(at.workspace, at.project, id, folder, before)
            .await?;
        place_of_folder(at, moved)
    } else if let Some(item) = items.iter().find(|one| one.id == id) {
        records
            .move_item(at.workspace, at.project, id, folder, before)
            .await?;
        WorkPlace {
            workspace_id: at.workspace,
            project_id: at.project,
            place: ActivityOfPlace::Item {
                id,
                kind: item.kind,
                title: item.title.as_str().to_owned(),
            },
        }
    } else {
        return Err(Refusal::new(
            "There is no such item and no such folder there. A thing moves within its project, or among what is in no project of its workspace. Only the person moves it to another one. change_ticket moves a ticket.",
        ));
    };
    Ok(Done::at(json!({ "moved": true }), about))
}

async fn folder_place(records: &Records, at: Place, id: Id) -> Result<WorkPlace, Refusal> {
    let folders = records.list_folders(at.workspace, at.project).await?;
    let folder =
        (folders.iter().find(|folder| folder.id == id)).ok_or(RecordError::FolderNotFound)?;
    Ok(place_of_folder(at, folder))
}

fn place_of_folder(at: Place, folder: &Folder) -> WorkPlace {
    WorkPlace {
        workspace_id: at.workspace,
        project_id: at.project,
        place: ActivityOfPlace::Folder {
            id: folder.id,
            title: folder.name.as_str().to_owned(),
        },
    }
}

fn saved(at: Place, folder: &Folder) -> Done {
    Done::at(describe(folder), place_of_folder(at, folder))
}

pub(super) fn describe(folder: &Folder) -> Value {
    json!({ "id": folder.id, "name": folder.name, "in": folder.parent_id, "place": folder.place, "revision": folder.revision })
}

/// The top level of a project, or of a workspace itself.
async fn top_of(records: &Records, at: Place) -> Result<WorkPlace, Refusal> {
    let projects = records.list_projects(at.workspace).await?;
    let project = projects
        .iter()
        .find(|project| Some(project.id) == at.project);
    Ok(WorkPlace {
        workspace_id: at.workspace,
        project_id: at.project,
        place: project.map_or(ActivityOfPlace::Workspace, |project| {
            ActivityOfPlace::Project {
                id: project.id,
                title: project.details.name.as_str().to_owned(),
            }
        }),
    })
}
