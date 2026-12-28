//! The database of every record, `strander.db` in the data folder: SQLite, in the app itself. Each function here is one
//! transaction, so that a change and what [`changes`] says of it are both there or neither is, whatever happens to
//! the app meanwhile. Another process can read and write it at the same time.
//!
//! What cannot be read is refused and stays as it is, and so does what a newer Strander wrote.

use std::fs;
use std::io;
use std::ops::Deref;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use rusqlite::config::DbConfig;
use rusqlite::{Connection, ErrorCode, OpenFlags, Transaction, TransactionBehavior};

use self::update::Step;
use super::{Actor, RecordError};
use crate::values::Id;

mod activity;
mod announcements;
mod attachments;
mod changes;
mod codebases;
mod columns;
mod folders;
mod import;
mod items;
mod moves;
mod pins;
mod places;
mod projects;
mod reminders;
mod reviews;
mod search;
mod tickets;
mod trackers;
mod undo;
mod update;

pub(super) const FILE_NAME: &str = "strander.db";
/// The name of the database while Strander was called Rover.
const FORMER_FILE_NAME: &str = "rover.db";
/// The tables of the last version. Every change of one, or of what one says, is made here and as a new step of
/// [`update::STEPS`], for the databases that are there.
const TABLES: &str = include_str!("store/schema.sql");
/// How long a call waits while another process writes.
const WAIT: Duration = Duration::from_secs(5);

/// The database, which the first call opens, for somebody who reads and changes it. The calls of this process run one at a
/// time, and each blocks on the disk. Clones share the database.
#[derive(Debug, Clone)]
pub(super) struct Store {
    data_folder: PathBuf,
    /// Where Strander kept the database while it was called Rover.
    former_folder: Option<PathBuf>,
    connection: Arc<Mutex<Option<Connection>>>,
    actor: Actor,
    /// Whether nothing is said of Personal.
    is_without_personal: bool,
}

/// A transaction that changes something, and who asked for it.
pub(super) struct Writing<'t> {
    transaction: &'t Transaction<'t>,
    actor: &'t Actor,
}

impl<'t> Deref for Writing<'t> {
    type Target = Transaction<'t>;

    fn deref(&self) -> &Self::Target {
        self.transaction
    }
}

impl Store {
    pub(super) fn new(data_folder: &Path, former_folder: Option<&Path>) -> Self {
        Self {
            data_folder: data_folder.to_owned(),
            former_folder: former_folder.map(Path::to_owned),
            connection: Arc::new(Mutex::new(None)),
            actor: Actor::Person,
            is_without_personal: false,
        }
    }

    /// The same database for somebody else.
    pub(super) fn by(&self, actor: Actor) -> Self {
        Self {
            actor,
            ..self.clone()
        }
    }

    /// The same database for somebody who is told nothing of Personal.
    pub(super) fn without_personal(&self) -> Self {
        Self {
            is_without_personal: true,
            ..self.clone()
        }
    }

    /// The workspace of which nothing is said, if any.
    fn hidden(&self, transaction: &Transaction<'_>) -> rusqlite::Result<Option<Id>> {
        if !self.is_without_personal {
            return Ok(None);
        }
        projects::personal(transaction).map(Some)
    }

    /// Gives `work` the records as they are at one moment.
    fn read<T>(
        &self,
        work: impl FnOnce(&Transaction<'_>) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.with(TransactionBehavior::Deferred, work)
    }

    /// The same for work that changes them, while nothing else does. When it fails nothing is changed.
    fn write<T>(
        &self,
        work: impl FnOnce(&Writing<'_>) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        let done = self.with(TransactionBehavior::Immediate, |transaction| {
            work(&Writing {
                transaction,
                actor: &self.actor,
            })
        })?;
        self.remove_deleted_files();
        Ok(done)
    }

    /// Whatever was deleted is gone for the person by now, so a file that is still there fails nothing.
    fn remove_deleted_files(&self) {
        let kept = (self.connection.lock()).unwrap_or_else(PoisonError::into_inner);
        if let Some(connection) = &*kept
            && let Err(error) = attachments::remove_deleted(connection, &self.data_folder)
        {
            log::warn!("The files of deleted attachments could not be removed: {error}");
        }
    }

    fn with<T>(
        &self,
        behavior: TransactionBehavior,
        work: impl FnOnce(&Transaction<'_>) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        // A panic while it was held rolled its transaction back.
        let mut kept = (self.connection.lock()).unwrap_or_else(PoisonError::into_inner);
        let connection = match &mut *kept {
            Some(connection) => connection,
            None => {
                if let Some(former) = &self.former_folder {
                    take_over(former, &self.data_folder)?;
                }
                attachments::tidy(&self.data_folder);
                kept.insert(open(&self.data_folder, update::STEPS)?)
            }
        };
        let done = (|| {
            let transaction = connection.transaction_with_behavior(behavior)?;
            let result = work(&transaction)?;
            transaction.commit()?;
            Ok(result)
        })();
        // The next call opens the file that the person put in the place of a damaged one.
        if matches!(done, Err(RecordError::Damaged(_))) {
            *kept = None;
        }
        done
    }
}

fn on_disk(error: io::Error) -> RecordError {
    RecordError::Storage(error.to_string())
}

/// Copies the database from when Strander was called Rover, once: when there is none of Strander yet. That one stays as it
/// is, for the person to go back to.
fn take_over(former_folder: &Path, data_folder: &Path) -> Result<(), RecordError> {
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
fn open(data_folder: &Path, steps: &[Step]) -> Result<Connection, RecordError> {
    fs::create_dir_all(data_folder).map_err(on_disk)?;
    let path = data_folder.join(FILE_NAME);
    if matches!(fs::exists(&path), Ok(false)) {
        // What cannot be read is found out in memory, so that it leaves no empty database behind.
        prepare(&mut Connection::open_in_memory()?, data_folder, steps)?;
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
    prepare(&mut connection, data_folder, steps)?;
    connection.pragma_update(None, "foreign_keys", true)?;
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    changes::forget_old(&transaction)?;
    transaction.commit()?;
    import::set_aside(data_folder);
    Ok(connection)
}

/// Makes the tables of a new database, with what an older Strander kept in files, or brings those of an older version to
/// this one, all at once or not at all.
fn prepare(
    connection: &mut Connection,
    data_folder: &Path,
    steps: &[Step],
) -> Result<(), RecordError> {
    // Only outside a transaction, and SQLite as it is built here has them on.
    connection.pragma_update(None, "foreign_keys", false)?;
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    // Another Strander can have made them since the file was opened, also a newer one.
    let found = version(&transaction)?;
    let left = steps_left(found, steps)?;
    if found == 0 {
        transaction.execute_batch(TABLES)?;
        import::import(&transaction, data_folder)?;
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
fn version(connection: &Connection) -> rusqlite::Result<i64> {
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
