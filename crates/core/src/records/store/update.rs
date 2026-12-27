//! What brings the database of an older Rover to the tables of this one. It is copied first, and then changed all at once
//! or not at all.

use std::fs::{self, File};
use std::io;
use std::path::Path;

use rusqlite::{Connection, OpenFlags, Transaction};

use super::{FILE_NAME, WAIT};
use crate::records::RecordError;

/// Takes the database from one version to the next. Foreign keys are off meanwhile, so that a table can be made anew, and
/// all of them are checked at the end.
pub(super) type Step = fn(&Transaction<'_>) -> Result<(), RecordError>;

/// Every step there was, the one from version 1 to version 2 first. A new one goes to the end and raises the version by
/// that alone. One that was released never changes, because a person's database may have been through it.
pub(super) const STEPS: &[Step] = &[let_documents_be_presented, know_canvases];

/// A document says from now on where a new screen starts, in its content. One that does not say it starts them at the
/// default, so nothing is written here, and an older Rover refuses what it does not know.
fn let_documents_be_presented(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// A canvas is a kind of item from now on. No table changes, but an older Rover cannot read one, so it refuses them all.
fn know_canvases(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// The database as it was before the last update. There is one alone, because it also has what was deleted for good since.
pub(super) const COPY: &str = "rover-before-update.db";
/// The copy while it is written.
const UNFINISHED: &str = "rover-before-update.db.part";

/// Takes the `steps` that are left, while nobody else can write.
pub(super) fn run(
    transaction: &Transaction<'_>,
    data_folder: &Path,
    steps: &[Step],
) -> Result<(), RecordError> {
    copy(data_folder)?;
    for step in steps {
        step(transaction)?;
    }
    Ok(())
}

/// Puts a copy of the database beside it. SQLite makes it, so it also has what stands in `rover.db-wal` alone. It is on
/// the disk before anything is changed.
fn copy(data_folder: &Path) -> Result<(), RecordError> {
    let unfinished = data_folder.join(UNFINISHED);
    let on_disk = |error: io::Error| RecordError::Storage(format!("{COPY}: {error}"));
    match fs::remove_file(&unfinished) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => return Err(on_disk(error)),
        _ => {}
    }
    // Of its own, because `VACUUM` runs in no transaction. It sees the database as it was before this one.
    let connection = Connection::open_with_flags(
        data_folder.join(FILE_NAME),
        OpenFlags::SQLITE_OPEN_READ_WRITE,
    )?;
    connection.busy_timeout(WAIT)?;
    let path = (unfinished.to_str())
        .ok_or_else(|| RecordError::Storage("the path of the data folder is no text".into()))?;
    connection.execute("VACUUM INTO ?1", [path])?;
    (File::options().write(true).open(&unfinished))
        .and_then(|file| file.sync_all())
        .and_then(|()| fs::rename(&unfinished, data_folder.join(COPY)))
        .and_then(|()| File::open(data_folder)?.sync_all())
        .map_err(on_disk)
}

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use rusqlite::TransactionBehavior;
    use tempfile::TempDir;

    use super::super::{open, version};
    use super::*;

    const ADD_COLUMN: Step = |transaction| {
        transaction.execute_batch("ALTER TABLE workspaces ADD COLUMN motto TEXT")?;
        Ok(())
    };
    /// Makes the table anew, which others point to, as SQLite asks for what `ALTER TABLE` cannot do.
    const REMAKE_TABLE: Step = |transaction| {
        transaction.execute_batch(
            "CREATE TABLE remade (number INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, name TEXT) STRICT;
             INSERT INTO remade SELECT number, id, name FROM workspaces;
             DROP TABLE workspaces;
             ALTER TABLE remade RENAME TO workspaces;",
        )?;
        Ok(())
    };
    const LOSE_WORKSPACES: Step = |transaction| {
        transaction.execute_batch("DELETE FROM workspaces")?;
        Ok(())
    };
    const FAIL: Step = |_| Err(RecordError::Storage("no space".into()));

    fn fixture(version: usize) -> PathBuf {
        Path::new(env!("CARGO_MANIFEST_DIR"))
            .join(format!("tests/fixtures/databases/version-{version}.db"))
    }

    /// A data folder with the database of version 1.
    fn data_folder() -> TempDir {
        let folder = tempfile::tempdir().unwrap();
        fs::copy(fixture(1), folder.path().join(FILE_NAME)).unwrap();
        folder
    }

    fn names(connection: &Connection) -> Vec<String> {
        let mut rows = (connection.prepare("SELECT name FROM workspaces ORDER BY number")).unwrap();
        let names = rows.query_map([], |row| row.get(0)).unwrap();
        names.map(Result::unwrap).collect()
    }

    fn at(folder: &TempDir, name: &str) -> Connection {
        Connection::open(folder.path().join(name)).unwrap()
    }

    #[test]
    fn should_take_each_step_once_and_keep_a_copy_from_before() {
        let folder = data_folder();

        let steps = [ADD_COLUMN, REMAKE_TABLE];
        drop(open(folder.path(), &steps[..1]).unwrap());
        assert_eq!(version(&at(&folder, COPY)).unwrap(), 1);
        drop(open(folder.path(), &steps).unwrap());
        let connection = open(folder.path(), &steps).unwrap();

        assert_eq!(version(&connection).unwrap(), 3);
        assert_eq!(names(&connection), ["Acme", "Private"]);
        let copy = at(&folder, COPY);
        assert_eq!(version(&copy).unwrap(), 2);
        assert_eq!(names(&copy), ["Acme", "Private"]);
        let projects: i64 = (connection)
            .query_one("SELECT count(*) FROM projects", [], |row| row.get(0))
            .unwrap();
        assert_eq!(
            projects, 1,
            "what points to a table that is made anew stays"
        );
    }

    #[test]
    fn should_copy_what_stands_in_the_log_of_the_database_alone() {
        let folder = data_folder();
        // It stays open, so nothing is written from the log into the database, as after an abrupt end.
        let other = open(folder.path(), &[]).unwrap();
        (other.pragma_update(None, "wal_autocheckpoint", 0)).unwrap();
        (other.execute("UPDATE workspaces SET name = 'Late' WHERE number = 1", [])).unwrap();

        let connection = open(folder.path(), &[ADD_COLUMN]).unwrap();

        assert_eq!(names(&connection), ["Late", "Private"]);
        assert_eq!(names(&at(&folder, COPY)), ["Late", "Private"]);
    }

    #[test]
    fn should_leave_the_database_as_it_was_when_a_step_fails() {
        for bad in [FAIL, LOSE_WORKSPACES] {
            let folder = data_folder();

            let failed = open(folder.path(), &[ADD_COLUMN, bad]);

            assert!(matches!(failed, Err(RecordError::UpdateFailed(_))));
            let connection = open(folder.path(), &[]).expect("the older Rover opens it");
            assert_eq!(version(&connection).unwrap(), 1);
            assert_eq!(names(&connection), ["Acme", "Private"]);
            assert!(connection.prepare("SELECT motto FROM workspaces").is_err());
        }
    }

    #[test]
    fn should_change_nothing_without_a_copy() {
        let folder = data_folder();
        fs::create_dir(folder.path().join(COPY)).unwrap();

        let failed = open(folder.path(), &[ADD_COLUMN]);

        assert!(matches!(failed, Err(RecordError::UpdateFailed(_))));
        assert_eq!(version(&at(&folder, FILE_NAME)).unwrap(), 1);
    }

    #[test]
    fn should_make_no_copy_when_there_is_nothing_to_update() {
        let folder = data_folder();

        drop(open(folder.path(), &[]).unwrap());

        assert!(!folder.path().join(COPY).exists());
    }

    /// The columns, the keys and the indexes of every table, whatever the order of the columns.
    fn shape(connection: &Connection) -> Vec<String> {
        let mut rows = connection
            .prepare(
                "SELECT format('%s.%s %s %d %d %s', t.name, c.name, c.type, c.\"notnull\", c.pk, c.dflt_value)
                   FROM pragma_table_list t JOIN pragma_table_xinfo(t.name) c
                 UNION ALL
                 SELECT format('%s.%s > %s.%s %s', t.name, k.\"from\", k.\"table\", k.\"to\", k.on_delete)
                   FROM pragma_table_list t JOIN pragma_foreign_key_list(t.name) k
                 UNION ALL
                 SELECT format('%s: %s', name, sql) FROM sqlite_schema WHERE type <> 'table'
                 ORDER BY 1",
            )
            .unwrap();
        let shape = rows.query_map([], |row| row.get(0)).unwrap();
        shape.map(Result::unwrap).collect()
    }

    /// `tests/databases.rs` reads what is in them.
    #[test]
    fn should_bring_the_database_of_every_version_to_the_tables_of_a_new_one() {
        let new = tempfile::tempdir().unwrap();
        let new = shape(&open(new.path(), STEPS).unwrap());
        assert!(new.len() > 60, "{new:#?}");
        for version in 1..=STEPS.len() + 1 {
            let folder = tempfile::tempdir().unwrap();
            fs::copy(fixture(version), folder.path().join(FILE_NAME))
                .unwrap_or_else(|error| panic!("a stored database of version {version}: {error}"));

            let mut connection = open(folder.path(), STEPS).unwrap();

            assert_eq!(shape(&connection), new, "version {version}");
            (connection.transaction_with_behavior(TransactionBehavior::Immediate)).unwrap();
        }
    }
}
