//! What is not text in a linked folder: images, which Strander draws, and whatever opens in another app of the person.

use serde::{Deserialize, Serialize};
use strander_core::foundation::values::{Line, Way};
use strander_core::records::Records;
use tauri::State;
use tauri::ipc::Response;
use time::OffsetDateTime;
use ts_rs::TS;

use super::LinkedFolderOfProject;
use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::system::open::{Apps, AppsOfFile, InstalledApp};

/// A file of a linked folder.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct LinkedFilePlace {
    folder: LinkedFolderOfProject,
    #[ts(type = "string")]
    path: Way,
}

/// A file of a linked folder, and the app that the person opens it in.
#[derive(Debug, Deserialize, TS)]
#[serde(deny_unknown_fields)]
#[ts(export)]
pub struct LinkedFileForApp {
    folder: LinkedFolderOfProject,
    #[ts(type = "string")]
    path: Way,
    /// The identifier of the app.
    #[ts(type = "string")]
    app: Line<200>,
}

/// What is known of a file without a look into it.
#[derive(Debug, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkedFileFacts {
    /// How large it is, in bytes.
    #[ts(type = "number")]
    size: u64,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    changed_at: OffsetDateTime,
}

/// The apps of this Mac that open a file.
#[derive(Debug, Serialize, TS)]
#[ts(export)]
pub struct AppsOfLinkedFile {
    /// The app that the Finder opens it in, unless that one could run it.
    app: Option<InstalledApp>,
    /// Every app that opens it, that one too.
    apps: Vec<InstalledApp>,
}

/// How large a file of a linked folder is, and when it was changed.
#[tauri::command]
pub async fn look_at_linked_file(
    records: State<'_, Records>,
    args: Checked<LinkedFilePlace>,
) -> Result<LinkedFileFacts, CommandError> {
    let Checked(LinkedFilePlace { folder, path }) = args;
    let (size, changed_at) = folder.code(&records).await?.facts_of(path).await?;
    Ok(LinkedFileFacts { size, changed_at })
}

/// The apps that a file of a linked folder can be opened in.
#[tauri::command]
pub async fn list_apps_of_linked_file(
    records: State<'_, Records>,
    apps: State<'_, Apps>,
    args: Checked<LinkedFilePlace>,
) -> Result<AppsOfLinkedFile, CommandError> {
    let Checked(LinkedFilePlace { folder, path }) = args;
    let file = folder.code(&records).await?.place_of(path).await?;
    let found = apps.of_file(file).await;
    let AppsOfFile { own, all } = found.map_err(CommandError::internal)?;
    Ok(AppsOfLinkedFile {
        app: own,
        apps: all,
    })
}

/// Opens a file of a linked folder in one of these apps.
#[tauri::command]
pub async fn open_linked_file(
    records: State<'_, Records>,
    apps: State<'_, Apps>,
    args: Checked<LinkedFileForApp>,
) -> Result<(), CommandError> {
    let Checked(LinkedFileForApp { folder, path, app }) = args;
    let file = folder.code(&records).await?.place_of(path).await?;
    let is_open = apps.open_file(app.as_str(), file).await;
    if is_open.map_err(CommandError::internal)? {
        return Ok(());
    }
    Err(CommandError::user(
        "code.no-app",
        "The app did not open the file.",
    ))
}

/// An image of a linked folder, as its bytes.
#[tauri::command]
pub async fn read_linked_image(
    records: State<'_, Records>,
    args: Checked<LinkedFilePlace>,
) -> Result<Response, CommandError> {
    let Checked(LinkedFilePlace { folder, path }) = args;
    let image = folder.code(&records).await?.image(path).await?;
    Ok(Response::new(image))
}
