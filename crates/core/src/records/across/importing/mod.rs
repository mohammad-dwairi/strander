//! What an older Strander kept in JSON files beside where the database is now: `projects.json` with the workspaces and the
//! projects, the items of each in the folder `items`, and the reminders in the folder `reminders`.
//!
//! The files are read into a new database whole, or it is not made and they stay as they are. After that they are put
//! into a folder of their own, [`SET_ASIDE`], and never deleted.

mod items_file;
mod projects_file;
mod version_1;
mod version_2;

use std::collections::HashSet;
use std::path::Path;
use std::{fs, io};

use rusqlite::Transaction;
use serde::Deserialize;
use serde_json::{Value, json};
use time::OffsetDateTime;

use crate::foundation::local_files;
use crate::foundation::local_files::LocalError;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::content::{folder, item, link};
use crate::records::database::opening::FILE_NAME;
use crate::records::home::reminder;
use crate::records::home::reminder::Reminder;
use crate::records::places::place::Place;
use crate::records::places::{project, workspace};

/// The folder that the files are put into, with a number behind it when there is one already.
const SET_ASIDE: &str = "before-database";
const REMINDERS: &str = "reminders";
const REMINDERS_VERSION: u64 = 1;

/// The version of the `projects.json` that is left in the place of the old one, and has nothing in it: an older Strander
/// refuses it, where it would begin anew without the file.
const MOVED: u64 = projects_file::VERSION + 1;

#[derive(Default, Deserialize)]
#[serde(deny_unknown_fields)]
struct Reminders {
    #[serde(rename = "version")]
    _version: u64,
    reminders: Vec<Reminder>,
}

/// Reads all that the files in `data_folder` hold into the new database.
pub(in crate::records) fn import(
    transaction: &Transaction<'_>,
    data_folder: &Path,
) -> Result<(), RecordError> {
    let path = data_folder.join(projects_file::FILE_NAME);
    if is_moved(&path)? {
        // To begin anew would look as if everything was lost.
        return Err(RecordError::Damaged(format!("{FILE_NAME} is missing")));
    }
    let file = local_files::read::<projects_file::Document>(&path, projects_file::VERSION)
        .map_err(|error| refused(projects_file::FILE_NAME, error, RecordError::Damaged))?
        .unwrap_or_default();
    let in_projects = |error| twice(projects_file::FILE_NAME, error, RecordError::Damaged);

    for workspace in &file.workspaces {
        // The files alone tell when a link was made or something was deleted.
        let mut saved = local_files::written_at(&reminders_path(data_folder, workspace.id))?;
        let of_workspace = (file.projects.iter()).filter(|p| p.workspace_id == workspace.id);
        for project in of_workspace.map(|project| Some(project.id)).chain([None]) {
            let at = Place {
                workspace: workspace.id,
                project,
            };
            saved = saved.max(local_files::written_at(&items_file::path(data_folder, at))?);
        }
        workspace::insert(transaction, workspace, saved.map(OffsetDateTime::from))
            .map_err(in_projects)?;
    }
    let workspaces: HashSet<_> = file.workspaces.iter().map(|w| w.id).collect();
    for project in &file.projects {
        if !workspaces.contains(&project.workspace_id) {
            log::warn!(
                "The project {} is in no workspace and stays in its file.",
                project.id
            );
            continue;
        }
        project::insert(transaction, project).map_err(in_projects)?;
        let at = Place {
            workspace: project.workspace_id,
            project: Some(project.id),
        };
        import_items(transaction, data_folder, at)?;
    }
    for workspace in &file.workspaces {
        let at = Place {
            workspace: workspace.id,
            project: None,
        };
        import_items(transaction, data_folder, at)?;

        let path = reminders_path(data_folder, workspace.id);
        let name = name_of(&path);
        let file = local_files::read::<Reminders>(&path, REMINDERS_VERSION)
            .map_err(|error| refused(&name, error, RecordError::RemindersDamaged))?;
        for reminder in &file.unwrap_or_default().reminders {
            reminder::insert(transaction, workspace.id, reminder)
                .map_err(|error| twice(&name, error, RecordError::RemindersDamaged))?;
        }
    }
    Ok(())
}

fn import_items(
    transaction: &Transaction<'_>,
    data_folder: &Path,
    at: Place,
) -> Result<(), RecordError> {
    let path = items_file::path(data_folder, at);
    let name = name_of(&path);
    let twice = |error| twice(&name, error, RecordError::ItemsDamaged);
    let mut file = items_file::Document::read(&path, at.project)
        .map_err(|error| refused(&name, error, RecordError::ItemsDamaged))?;
    for folder in &file.folders {
        folder::insert(transaction, at, folder).map_err(twice)?;
    }
    let mut ids = HashSet::new();
    for item in file.take_items(at.project) {
        item::insert(transaction, at.workspace, &item).map_err(twice)?;
        ids.insert(item.id);
    }
    // One that leads nowhere was never shown.
    for &(one, other) in &file.links {
        if one != other && ids.contains(&one) && ids.contains(&other) {
            link::insert(transaction, one, other).map_err(twice)?;
        }
    }
    Ok(())
}

/// Puts the files that were read into the database out of its way. It goes on where it was stopped, and what it cannot do
/// is only logged, because the database has everything.
pub(in crate::records) fn set_aside(data_folder: &Path) {
    let path = data_folder.join(projects_file::FILE_NAME);
    // Without the file, or with the one that is left in its place, there is nothing to do.
    if !matches!(fs::exists(&path), Ok(true)) || matches!(is_moved(&path), Ok(true)) {
        return;
    }
    match move_files(data_folder, &path) {
        Ok(folder) => log::info!("The files of an older Strander are in {folder} now."),
        Err(error) => log::warn!("The files of an older Strander were not put aside: {error}"),
    }
}

fn move_files(data_folder: &Path, projects: &Path) -> Result<String, LocalError> {
    let bytes = fs::read(projects)?;
    let names = [items_file::FOLDER, REMINDERS];
    // The folder of a move that was stopped is taken again.
    let is_free = |name: &String| {
        let folder = data_folder.join(name);
        let copy = fs::read(folder.join(projects_file::FILE_NAME));
        copy.map_or_else(
            |error| error.kind() == io::ErrorKind::NotFound,
            |copy| copy == bytes,
        ) && (names.iter())
            .all(|name| !data_folder.join(name).exists() || !folder.join(name).exists())
    };
    let name = std::iter::once(SET_ASIDE.to_owned())
        .chain((2..).map(|number| format!("{SET_ASIDE}-{number}")))
        .find(is_free)
        .expect("the names have no end");
    let folder = data_folder.join(&name);
    fs::create_dir_all(&folder)?;
    // A copy, because `projects.json` is replaced and never missing.
    let copy = folder.join(projects_file::FILE_NAME);
    fs::copy(projects, &copy)?;
    fs::File::options().write(true).open(&copy)?.sync_all()?;
    for name in names {
        if data_folder.join(name).exists() {
            fs::rename(data_folder.join(name), folder.join(name))?;
        }
    }
    local_files::write(projects, &json!({"version": MOVED, "movedTo": FILE_NAME}))?;
    Ok(name)
}

/// Whether the file at `path` is the one that is left once the records are in the database.
fn is_moved(path: &Path) -> Result<bool, RecordError> {
    Ok(match local_files::read::<Value>(path, MOVED) {
        Ok(Some(file)) => file["version"] == MOVED && file["movedTo"] == FILE_NAME,
        // Whoever reads it as what it was says what is wrong with it.
        Ok(None) | Err(LocalError::Damaged(_) | LocalError::NewerVersion) => false,
        Err(error) => return Err(error.into()),
    })
}

fn reminders_path(data_folder: &Path, workspace: Id) -> std::path::PathBuf {
    data_folder
        .join(REMINDERS)
        .join(format!("{workspace}.json"))
}

/// The name of a file with that of its folder, for the log: both are Strander's own.
fn name_of(path: &Path) -> String {
    let folder = path.parent().and_then(Path::file_name);
    let names = folder.into_iter().chain(path.file_name());
    names
        .map(|name| name.to_string_lossy())
        .collect::<Vec<_>>()
        .join("/")
}

/// Tells the damaged files from each other: the person restores another one.
fn refused(name: &str, error: LocalError, damaged: fn(String) -> RecordError) -> RecordError {
    match error {
        LocalError::Damaged(place) => damaged(format!("{name}: {place}")),
        other => other.into(),
    }
}

/// The database refuses two records of one id, which only a file that was changed by hand has.
fn twice(name: &str, error: rusqlite::Error, damaged: fn(String) -> RecordError) -> RecordError {
    match error.sqlite_error_code() {
        Some(rusqlite::ErrorCode::ConstraintViolation) => damaged(format!("{name}: {error}")),
        _ => error.into(),
    }
}
