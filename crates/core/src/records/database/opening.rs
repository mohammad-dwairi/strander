use std::fs;
use std::path::Path;
use std::time::Duration;

use rusqlite::config::DbConfig;
use rusqlite::{Connection, ErrorCode, OpenFlags, Transaction, TransactionBehavior};

use super::update::Step;
use super::{Hooks, changes, on_disk, update};
use crate::records::RecordError;

pub(in crate::records) const FILE_NAME: &str = "strander.db";

/// The name of the database while Strander was called Rover.
const FORMER_FILE_NAME: &str = "rover.db";

/// The tables of the last version. Every change of one, or of what one says, is made here and as a new step of
/// [`update::STEPS`], for the databases that are there.
const TABLES: &str = include_str!("schema.sql");

/// How long a call waits while another process writes.
pub(super) const WAIT: Duration = Duration::from_secs(5);

/// Copies the database from when Strander was called Rover, once: when there is none of Strander yet. That one stays as it
/// is, for the person to go back to.
pub(super) fn take_over(former_folder: &Path, data_folder: &Path) -> Result<(), RecordError> {
    let former = former_folder.join(FORMER_FILE_NAME);
    if fs::exists(data_folder.join(FILE_NAME)).map_err(on_disk)?
        || !fs::exists(&former).map_err(on_disk)?
    {
        return Ok(());
    }
    fs::create_dir_all(data_folder).map_err(on_disk)?;
    update::copy(&former, data_folder, FILE_NAME)?;
    log::info!("The database from when Strander was called Rover was copied.");
    Ok(())
}

/// Opens the database and brings it to the version after the last of `steps`.
pub(super) fn open(
    data_folder: &Path,
    steps: &[Step],
    hooks: Hooks,
) -> Result<Connection, RecordError> {
    (hooks.before_open)(data_folder);
    fs::create_dir_all(data_folder).map_err(on_disk)?;
    let path = data_folder.join(FILE_NAME);
    if matches!(fs::exists(&path), Ok(false)) {
        // What cannot be read is found out in memory, so that it leaves no empty database behind.
        prepare(
            &mut Connection::open_in_memory()?,
            data_folder,
            steps,
            hooks,
        )?;
    }
    let flags = OpenFlags::SQLITE_OPEN_READ_WRITE
        | OpenFlags::SQLITE_OPEN_CREATE
        | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let mut connection = Connection::open_with_flags(path, flags)?;
    connection.busy_timeout(WAIT)?;
    // Before anything is set, because a setting can write.
    steps_left(version(&connection)?, steps)?;
    connection.set_db_config(DbConfig::SQLITE_DBCONFIG_DEFENSIVE, true)?;
    connection.set_db_config(DbConfig::SQLITE_DBCONFIG_TRUSTED_SCHEMA, false)?;
    // Readers and a writer do not wait for each other.
    connection.pragma_update(None, "journal_mode", "WAL")?;
    // What a call says is saved is on the disk, on a Mac past the disk's own memory too.
    connection.pragma_update(None, "synchronous", "FULL")?;
    connection.pragma_update(None, "fullfsync", true)?;
    connection.pragma_update(None, "checkpoint_fullfsync", true)?;
    // What was deleted is written over in the file.
    connection.pragma_update(None, "secure_delete", true)?;
    prepare(&mut connection, data_folder, steps, hooks)?;
    connection.pragma_update(None, "foreign_keys", true)?;
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    changes::forget_old(&transaction)?;
    transaction.commit()?;
    (hooks.opened)(data_folder);
    Ok(connection)
}

/// Makes the tables of a new database, with what an older Strander kept in files, or brings those of an older version to
/// this one, all at once or not at all.
fn prepare(
    connection: &mut Connection,
    data_folder: &Path,
    steps: &[Step],
    hooks: Hooks,
) -> Result<(), RecordError> {
    // Only outside a transaction, and SQLite as it is built here has them on.
    connection.pragma_update(None, "foreign_keys", false)?;
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    // Another Strander can have made them since the file was opened, also a newer one.
    let found = version(&transaction)?;
    let left = steps_left(found, steps)?;
    if found == 0 {
        transaction.execute_batch(TABLES)?;
        (hooks.fill_new)(&transaction, data_folder)?;
        update::begin_personal(&transaction)?;
        return finish(transaction, steps);
    }
    if left.is_empty() {
        return Ok(());
    }
    update::run(&transaction, data_folder, left)
        .and_then(|()| finish(transaction, steps))
        .map_err(|error| match error {
            RecordError::Damaged(_) => error,
            error => RecordError::UpdateFailed(error.to_string()),
        })?;
    log::info!(
        "The database was brought from version {found} to {}.",
        newest(steps)
    );
    Ok(())
}

fn finish(transaction: Transaction<'_>, steps: &[Step]) -> Result<(), RecordError> {
    if transaction
        .prepare("PRAGMA foreign_key_check")?
        .exists([])?
    {
        return Err(RecordError::Storage(
            "a record names one that is not there".into(),
        ));
    }
    transaction.pragma_update(None, "user_version", newest(steps))?;
    Ok(transaction.commit()?)
}

/// The version of the tables after all of `steps`. The first one was 1.
fn newest(steps: &[Step]) -> usize {
    steps.len() + 1
}

/// Those of `steps` that a database of the version `found` has not been through.
fn steps_left(found: i64, steps: &[Step]) -> Result<&[Step], RecordError> {
    let taken = usize::try_from(found).map(|version| version.saturating_sub(1));
    (taken.ok())
        .and_then(|taken| steps.get(taken..))
        .ok_or(RecordError::NewerVersion)
}

/// The version of the tables, in SQLite's `user_version`, which is 0 in a new file.
pub(super) fn version(connection: &Connection) -> rusqlite::Result<i64> {
    connection.pragma_query_value(None, "user_version", |row| row.get(0))
}

/// The messages of SQLite name tables and columns, and never what stands in them.
impl From<rusqlite::Error> for RecordError {
    fn from(error: rusqlite::Error) -> Self {
        use rusqlite::Error::{
            FromSqlConversionFailure, IntegralValueOutOfRange, InvalidColumnType,
        };
        let is_damaged = match &error {
            FromSqlConversionFailure(..) | IntegralValueOutOfRange(..) | InvalidColumnType(..) => {
                true
            }
            error => matches!(
                error.sqlite_error_code(),
                Some(ErrorCode::DatabaseCorrupt | ErrorCode::NotADatabase)
            ),
        };
        if is_damaged {
            Self::Damaged(error.to_string())
        } else {
            Self::Storage(error.to_string())
        }
    }
}
