//! The database of every record, `rover.db` in the data folder: SQLite, in the app itself. Each function here is one
//! transaction, so that a change and what [`changes`] says of it are both there or neither is, whatever happens to
//! the app meanwhile. Another process can read and write it at the same time.
//!
//! What cannot be read is refused and stays as it is, and so does what a newer Rover wrote.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, PoisonError};
use std::time::Duration;

use rusqlite::config::DbConfig;
use rusqlite::{Connection, ErrorCode, OpenFlags, Transaction, TransactionBehavior};

use super::RecordError;

mod changes;
mod columns;
mod folders;
mod import;
mod items;
mod projects;
mod reminders;

pub(super) const FILE_NAME: &str = "rover.db";
/// The version of the tables, in SQLite's `user_version`, which is 0 in a new file. Raise it with every change of a
/// table or of what one says, and bring the version before to it in [`prepare`].
const VERSION: i64 = 1;
const TABLES: &str = include_str!("store/schema.sql");
/// How long a call waits while another process writes.
const WAIT: Duration = Duration::from_secs(5);

/// The database, which the first call opens. The calls of this process run one at a time, and each blocks on the disk.
#[derive(Debug)]
pub(super) struct Store {
    data_folder: PathBuf,
    connection: Mutex<Option<Connection>>,
}

impl Store {
    pub(super) fn new(data_folder: &Path) -> Self {
        Self {
            data_folder: data_folder.to_owned(),
            connection: Mutex::new(None),
        }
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
        work: impl FnOnce(&Transaction<'_>) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.with(TransactionBehavior::Immediate, work)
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
            None => kept.insert(open(&self.data_folder)?),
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

fn open(data_folder: &Path) -> Result<Connection, RecordError> {
    fs::create_dir_all(data_folder).map_err(|error| RecordError::Storage(error.to_string()))?;
    let flags = OpenFlags::SQLITE_OPEN_READ_WRITE
        | OpenFlags::SQLITE_OPEN_CREATE
        | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let mut connection = Connection::open_with_flags(data_folder.join(FILE_NAME), flags)?;
    connection.busy_timeout(WAIT)?;
    // Before anything is set, because a setting can write.
    if version(&connection)? > VERSION {
        return Err(RecordError::NewerVersion);
    }
    connection.set_db_config(DbConfig::SQLITE_DBCONFIG_DEFENSIVE, true)?;
    connection.set_db_config(DbConfig::SQLITE_DBCONFIG_TRUSTED_SCHEMA, false)?;
    // Readers and a writer do not wait for each other.
    connection.pragma_update(None, "journal_mode", "WAL")?;
    // What a call says is saved is on the disk, on a Mac past the disk's own memory too.
    connection.pragma_update(None, "synchronous", "FULL")?;
    connection.pragma_update(None, "fullfsync", true)?;
    connection.pragma_update(None, "checkpoint_fullfsync", true)?;
    connection.pragma_update(None, "foreign_keys", true)?;
    // What was deleted is written over in the file.
    connection.pragma_update(None, "secure_delete", true)?;
    prepare(&mut connection, data_folder)?;
    import::set_aside(data_folder);
    Ok(connection)
}

/// Makes the tables of a new database, with what an older Rover kept in files, all at once or not at all.
fn prepare(connection: &mut Connection, data_folder: &Path) -> Result<(), RecordError> {
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    // Another Rover can have made them since the file was opened, also a newer one.
    match version(&transaction)? {
        0 => {
            transaction.execute_batch(TABLES)?;
            import::import(&transaction, data_folder)?;
        }
        1..=VERSION => changes::forget_old(&transaction)?,
        _ => return Err(RecordError::NewerVersion),
    }
    transaction.pragma_update(None, "user_version", VERSION)?;
    Ok(transaction.commit()?)
}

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
