use std::fs;
use std::path::Path;
use std::time::Duration;

use rusqlite::config::DbConfig;
use rusqlite::{Connection, ErrorCode, OpenFlags, TransactionBehavior};
use time::OffsetDateTime;

use super::{Hooks, changes, on_disk};
use crate::records::RecordError;

const FILE_NAME: &str = "strander.db";

/// The version of the tables, which counts from 1. Whoever changes one, or what one says, raises it.
pub(super) const VERSION: i64 = 2;

const TABLES: &str = include_str!("schema.sql");

/// How long a call waits while another process writes.
const WAIT: Duration = Duration::from_secs(5);

/// Opens the database of the version `newest`, and makes it when there is none. One of an older version is set aside.
pub(super) fn open(
    data_folder: &Path,
    newest: i64,
    hooks: Hooks,
) -> Result<Connection, RecordError> {
    (hooks.before_open)(data_folder);
    fs::create_dir_all(data_folder).map_err(on_disk)?;
    let path = data_folder.join(FILE_NAME);
    let mut connection = connect(&path)?;
    // Before anything is set, because a setting can write.
    let found = version(&connection)?;
    if is_older(found, newest)? {
        set_aside(connection, data_folder, found)?;
        connection = connect(&path)?;
    }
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
    connection.pragma_update(None, "foreign_keys", true)?;
    let transaction = connection.transaction_with_behavior(TransactionBehavior::Immediate)?;
    // Another Strander can have made the tables since the file was opened, also a newer one.
    let found = version(&transaction)?;
    if found == 0 {
        transaction.execute_batch(TABLES)?;
        (hooks.fill_new)(&transaction)?;
        transaction.pragma_update(None, "user_version", newest)?;
    } else if is_older(found, newest)? {
        return Err(RecordError::Storage(
            "an older Strander has just made the database".into(),
        ));
    }
    changes::forget_old(&transaction)?;
    transaction.commit()?;
    Ok(connection)
}

fn connect(path: &Path) -> Result<Connection, RecordError> {
    let flags = OpenFlags::SQLITE_OPEN_READ_WRITE
        | OpenFlags::SQLITE_OPEN_CREATE
        | OpenFlags::SQLITE_OPEN_NO_MUTEX;
    let connection = Connection::open_with_flags(path, flags)?;
    connection.busy_timeout(WAIT)?;
    Ok(connection)
}

/// Gives the database of the version `found` another name in its folder, where nothing reads it any more. It fails, and leaves
/// everything as it was, while another process has it open.
fn set_aside(connection: Connection, data_folder: &Path, found: i64) -> Result<(), RecordError> {
    // Puts what stands in the `-wal` file beside it alone into the database, and removes that file.
    connection.pragma_update(None, "journal_mode", "DELETE")?;
    connection.close().map_err(|(_, error)| error)?;
    let moment = OffsetDateTime::now_utc().unix_timestamp();
    let name = format!("strander-version-{found}-{moment}.db");
    fs::rename(data_folder.join(FILE_NAME), data_folder.join(&name)).map_err(on_disk)?;
    log::warn!("The database of an older Strander is in {name} now, and a new one begins.");
    Ok(())
}

/// Whether the tables of the version `found` are those of an older Strander. A newer one is refused.
fn is_older(found: i64, newest: i64) -> Result<bool, RecordError> {
    match found {
        0 => Ok(false),
        _ if found > newest => Err(RecordError::NewerVersion),
        _ => Ok(found < newest),
    }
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

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;

    const HOOKS: Hooks = Hooks {
        before_open: |_| {},
        fill_new: |transaction| {
            transaction.execute("INSERT INTO people (id, created_at) VALUES ('new', 0)", [])?;
            Ok(())
        },
        changed: |_, _| {},
    };

    fn people(connection: &Connection) -> Vec<String> {
        let mut rows = connection.prepare("SELECT id FROM people").unwrap();
        let people = rows.query_map([], |row| row.get(0)).unwrap();
        people.map(Result::unwrap).collect()
    }

    /// A data folder with a database of version 1, in which somebody wrote.
    fn older() -> (TempDir, Connection) {
        let folder = tempfile::tempdir().unwrap();
        let connection = open(folder.path(), 1, HOOKS).unwrap();
        (connection.execute("UPDATE people SET id = 'old'", [])).unwrap();
        (folder, connection)
    }

    #[test]
    fn should_set_a_database_of_an_older_version_aside_and_begin_anew() {
        let (folder, connection) = older();
        drop(connection);

        let connection = open(folder.path(), 2, HOOKS).unwrap();

        assert_eq!(people(&connection), ["new"]);
        assert_eq!(version(&connection).unwrap(), 2);
        drop(connection);
        let names = fs::read_dir(folder.path()).unwrap();
        let mut names: Vec<_> = names.map(|file| file.unwrap().file_name()).collect();
        names.sort();
        assert_eq!(names.len(), 2, "{names:?}");
        assert!(
            names[0]
                .to_str()
                .unwrap()
                .starts_with("strander-version-1-")
        );
        let aside = Connection::open(folder.path().join(&names[0])).unwrap();
        assert_eq!(people(&aside), ["old"]);
        assert_eq!(people(&open(folder.path(), 2, HOOKS).unwrap()), ["new"]);
    }

    #[test]
    fn should_leave_a_database_of_an_older_version_that_is_open_elsewhere() {
        let (folder, connection) = older();

        assert!(open(folder.path(), 2, HOOKS).is_err());

        assert_eq!(people(&connection), ["old"]);
        assert_eq!(fs::read_dir(folder.path()).unwrap().count(), 3);
        assert_eq!(people(&open(folder.path(), 1, HOOKS).unwrap()), ["old"]);
    }
}
