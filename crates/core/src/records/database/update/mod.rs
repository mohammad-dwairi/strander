//! What brings the database of an older Strander to the tables of this one. It is copied first, and then changed all at once
//! or not at all.

mod steps;

use std::fs::File;
use std::path::Path;
use std::{fs, io};

use rusqlite::{Connection, OpenFlags, Transaction};

use super::opening::{FILE_NAME, WAIT};
use crate::records::RecordError;
pub(super) use steps::begin_personal;
use steps::{
    know_announcements, know_apps, know_attachments, know_canvases, know_codebases, know_diagrams,
    know_looks, know_more_colours, know_pages, know_pages_of_html, know_personal, know_pins,
    know_pull_requests, know_pull_requests_of_tickets, know_reviews, know_times, know_trackers,
    know_widths, know_worktrees, let_documents_be_presented,
};

/// Takes the database from one version to the next. Foreign keys are off meanwhile, so that a table can be made anew, and
/// all of them are checked at the end.
pub(super) type Step = fn(&Transaction<'_>) -> Result<(), RecordError>;

/// Every step there was, the one from version 1 to version 2 first. A new one goes to the end and raises the version by
/// that alone. One that was released never changes, because a person's database may have been through it.
pub(super) const STEPS: &[Step] = &[
    let_documents_be_presented,
    know_canvases,
    know_diagrams,
    know_pages,
    know_codebases,
    know_trackers,
    know_attachments,
    know_more_colours,
    know_apps,
    know_worktrees,
    know_pull_requests,
    know_reviews,
    know_pull_requests_of_tickets,
    know_announcements,
    know_pins,
    know_pages_of_html,
    know_looks,
    know_personal,
    know_widths,
    know_times,
];

/// The database as it was before the last update. There is one alone, because it also has what was deleted for good since.
const COPY: &str = "strander-before-update.db";

/// Takes the `steps` that are left, while nobody else can write.
pub(super) fn run(
    transaction: &Transaction<'_>,
    data_folder: &Path,
    steps: &[Step],
) -> Result<(), RecordError> {
    copy(&data_folder.join(FILE_NAME), data_folder, COPY)?;
    for step in steps {
        step(transaction)?;
    }
    Ok(())
}

/// Puts a copy of `database` into `folder` as `name`. SQLite makes it, so it also has what stands in the `-wal` file
/// beside the database alone. It has its name only once all of it is on the disk.
pub(super) fn copy(database: &Path, folder: &Path, name: &str) -> Result<(), RecordError> {
    let unfinished = folder.join(format!("{name}.part"));
    let on_disk = |error: io::Error| RecordError::Storage(format!("{name}: {error}"));
    match fs::remove_file(&unfinished) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(on_disk(error)),
        _ => {}
    }
    // Of its own, because `VACUUM` runs in no transaction. It sees the database as it was before this one.
    let connection = Connection::open_with_flags(database, OpenFlags::SQLITE_OPEN_READ_WRITE)?;
    connection.busy_timeout(WAIT)?;
    let path = (unfinished.to_str())
        .ok_or_else(|| RecordError::Storage("the path of the data folder is no text".into()))?;
    connection.execute("VACUUM INTO ?1", [path])?;
    (File::options().write(true).open(&unfinished))
        .and_then(|file| file.sync_all())
        .and_then(|()| fs::rename(&unfinished, folder.join(name)))
        .and_then(|()| File::open(folder)?.sync_all())
        .map_err(on_disk)
}
