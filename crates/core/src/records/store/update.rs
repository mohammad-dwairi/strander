//! What brings the database of an older Strander to the tables of this one. It is copied first, and then changed all at once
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
];

/// A document says from now on where a new screen starts, in its content. One that does not say it starts them at the
/// default, so nothing is written here, and an older Strander refuses what it does not know.
fn let_documents_be_presented(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// A canvas is a kind of item from now on. No table changes, but an older Strander cannot read one, so it refuses them all.
fn know_canvases(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// A canvas can have the shapes of a diagram from now on. The lines of one from before are read with what they lack.
fn know_diagrams(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// A canvas can have pages of paper from now on, and be without its dots. One from before is read with dots.
fn know_pages(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// A project can have codebases from now on. One from before has none.
fn know_codebases(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "CREATE TABLE codebases (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           project_id TEXT NOT NULL REFERENCES projects (id),
           folder TEXT NOT NULL,
           created_at INTEGER NOT NULL,
           UNIQUE (project_id, folder)
         ) STRICT;",
    )?;
    Ok(())
}

/// A ticket can have files attached from now on. One from before has none.
fn know_attachments(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "CREATE TABLE attachments (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  ticket_id TEXT NOT NULL REFERENCES tickets (id),
  name TEXT NOT NULL,
  size INTEGER NOT NULL,
  author_id TEXT NOT NULL REFERENCES people (id),
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX attachments_by_ticket ON attachments (ticket_id);
CREATE TABLE deleted_files (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE
) STRICT;
CREATE TRIGGER attachments_deleted AFTER DELETE ON attachments
BEGIN INSERT INTO deleted_files (id) VALUES (OLD.id); END;",
    )?;
    Ok(())
}

/// A project can be green, gold, orange or pink from now on. Those from before keep their colour, and an older Strander
/// refuses what it does not know.
fn know_more_colours(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// An app can write in Strander from now on, and what one did can be undone. All that is there is the person's.
fn know_apps(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "ALTER TABLE people ADD COLUMN app TEXT;
         ALTER TABLE operations ADD COLUMN undoes INTEGER;
         CREATE INDEX operations_by_undone ON operations (undoes);",
    )?;
    Ok(())
}

/// Strander can read the worktrees of a codebase from now on, once the person lets it. Nobody did before.
fn know_worktrees(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "ALTER TABLE codebases ADD COLUMN reads_worktrees INTEGER NOT NULL DEFAULT 0",
    )?;
    Ok(())
}

/// Strander can read the pull requests of a codebase from now on, once the person turns it on. Nobody did before.
fn know_pull_requests(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch("ALTER TABLE codebases ADD COLUMN pull_requests_of TEXT")?;
    Ok(())
}

/// What a person wants to say of a pull request is kept from now on. Nothing was before.
fn know_reviews(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "CREATE TABLE reviews (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           codebase_id TEXT NOT NULL REFERENCES codebases (id),
           repository TEXT NOT NULL,
           pull_request INTEGER NOT NULL,
           revision INTEGER NOT NULL,
           summary TEXT NOT NULL,
           created_at INTEGER NOT NULL,
           updated_at INTEGER NOT NULL,
           UNIQUE (codebase_id, repository, pull_request)
         ) STRICT;
         CREATE TABLE review_comments (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           review_id TEXT NOT NULL REFERENCES reviews (id),
           author_id TEXT NOT NULL REFERENCES people (id),
           revision INTEGER NOT NULL,
           commit_hash TEXT NOT NULL,
           path TEXT NOT NULL,
           side TEXT NOT NULL,
           first_line INTEGER NOT NULL,
           last_line INTEGER NOT NULL,
           text TEXT NOT NULL,
           created_at INTEGER NOT NULL,
           updated_at INTEGER NOT NULL
         ) STRICT;
         CREATE INDEX review_comments_by_review ON review_comments (review_id);",
    )?;
    Ok(())
}

/// A ticket can be linked to pull requests from now on. None was before.
fn know_pull_requests_of_tickets(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "CREATE TABLE ticket_pull_requests (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           ticket_id TEXT NOT NULL REFERENCES tickets (id),
           codebase_id TEXT NOT NULL REFERENCES codebases (id),
           repository TEXT NOT NULL,
           pull_request INTEGER NOT NULL,
           UNIQUE (ticket_id, codebase_id, repository, pull_request)
         ) STRICT;
         CREATE INDEX ticket_pull_requests_by_codebase ON ticket_pull_requests (codebase_id, repository, pull_request);",
    )?;
    Ok(())
}

/// A project and a workspace can have announcements from now on. Those from before have none.
fn know_announcements(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "CREATE TABLE announcements (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           workspace_id TEXT NOT NULL REFERENCES workspaces (id),
           project_id TEXT REFERENCES projects (id),
           revision INTEGER NOT NULL,
           title TEXT NOT NULL,
           text TEXT NOT NULL,
           author_id TEXT NOT NULL REFERENCES people (id),
           created_at INTEGER NOT NULL,
           updated_at INTEGER NOT NULL
         ) STRICT;
         CREATE INDEX announcements_by_place ON announcements (workspace_id, project_id);
         CREATE INDEX announcements_by_project ON announcements (project_id);",
    )?;
    Ok(())
}

/// Something can be pinned to a home page from now on. Nothing was before.
fn know_pins(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "CREATE TABLE pins (
           number INTEGER PRIMARY KEY,
           item_id TEXT REFERENCES items (id),
           tracker_id TEXT REFERENCES trackers (id),
           is_on_home INTEGER NOT NULL,
           UNIQUE (item_id, is_on_home),
           UNIQUE (tracker_id, is_on_home),
           CHECK ((item_id IS NULL) <> (tracker_id IS NULL))
         ) STRICT;",
    )?;
    Ok(())
}

/// A page of HTML is a kind of item from now on. No table changes, but an older Strander cannot read one.
fn know_pages_of_html(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// A plan, a document and a scratch can say from now on how they look. One from before looks as the person has it for all.
fn know_looks(_: &Transaction<'_>) -> Result<(), RecordError> {
    Ok(())
}

/// A project can have trackers from now on. One from before has none.
fn know_trackers(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    transaction.execute_batch(
        "CREATE TABLE people (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           created_at INTEGER NOT NULL
         ) STRICT;
         CREATE TABLE trackers (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           workspace_id TEXT NOT NULL REFERENCES workspaces (id),
           project_id TEXT NOT NULL REFERENCES projects (id),
           revision INTEGER NOT NULL,
           key TEXT NOT NULL,
           name TEXT NOT NULL,
           uses_sprints INTEGER NOT NULL,
           next_ticket INTEGER NOT NULL,
           created_at INTEGER NOT NULL,
           updated_at INTEGER NOT NULL,
           UNIQUE (workspace_id, key)
         ) STRICT;
         CREATE INDEX trackers_by_project ON trackers (project_id);
         CREATE TABLE tracker_columns (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           tracker_id TEXT NOT NULL REFERENCES trackers (id),
           place INTEGER NOT NULL,
           name TEXT NOT NULL,
           meaning TEXT NOT NULL
         ) STRICT;
         CREATE INDEX tracker_columns_by_tracker ON tracker_columns (tracker_id);
         CREATE TABLE sprints (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           tracker_id TEXT NOT NULL REFERENCES trackers (id),
           sprint_number INTEGER NOT NULL,
           revision INTEGER NOT NULL,
           details TEXT NOT NULL,
           state TEXT NOT NULL,
           result TEXT
         ) STRICT;
         CREATE INDEX sprints_by_tracker ON sprints (tracker_id);
         CREATE TABLE tickets (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           tracker_id TEXT NOT NULL REFERENCES trackers (id),
           ticket_number INTEGER NOT NULL,
           revision INTEGER NOT NULL,
           kind TEXT NOT NULL,
           title TEXT NOT NULL,
           parent_id TEXT REFERENCES tickets (id),
           column_id TEXT NOT NULL REFERENCES tracker_columns (id),
           sprint_id TEXT REFERENCES sprints (id),
           priority TEXT NOT NULL,
           labels TEXT NOT NULL,
           points INTEGER,
           due TEXT,
           colour TEXT,
           place TEXT NOT NULL,
           author_id TEXT NOT NULL REFERENCES people (id),
           created_at INTEGER NOT NULL,
           updated_at INTEGER NOT NULL,
           description TEXT NOT NULL,
           UNIQUE (tracker_id, ticket_number)
         ) STRICT;
         CREATE INDEX tickets_by_place ON tickets (tracker_id, place);
         CREATE INDEX tickets_by_parent ON tickets (parent_id);
         CREATE INDEX tickets_by_sprint ON tickets (sprint_id);
         CREATE INDEX tickets_by_column ON tickets (column_id);
         CREATE TABLE criteria (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           ticket_id TEXT NOT NULL REFERENCES tickets (id),
           text TEXT NOT NULL,
           is_done INTEGER NOT NULL
         ) STRICT;
         CREATE INDEX criteria_by_ticket ON criteria (ticket_id);
         CREATE TABLE comments (
           number INTEGER PRIMARY KEY,
           id TEXT NOT NULL UNIQUE,
           ticket_id TEXT NOT NULL REFERENCES tickets (id),
           revision INTEGER NOT NULL,
           author_id TEXT NOT NULL REFERENCES people (id),
           text TEXT NOT NULL,
           created_at INTEGER NOT NULL,
           updated_at INTEGER NOT NULL
         ) STRICT;
         CREATE INDEX comments_by_ticket ON comments (ticket_id);
         CREATE TABLE ticket_links (
           number INTEGER PRIMARY KEY,
           ticket_id TEXT NOT NULL REFERENCES tickets (id),
           item_id TEXT NOT NULL REFERENCES items (id),
           UNIQUE (ticket_id, item_id)
         ) STRICT;
         CREATE INDEX ticket_links_by_item ON ticket_links (item_id);",
    )?;
    Ok(())
}

/// The database as it was before the last update. There is one alone, because it also has what was deleted for good since.
pub(super) const COPY: &str = "strander-before-update.db";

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

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use rusqlite::TransactionBehavior;
    use serde_json::{Value, json};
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
    /// Gives every plan another shape: `approach` is called `how`, and a step can be done.
    const RESHAPE_PLANS: Step = |transaction| {
        let mut plans = transaction.prepare("SELECT id, content FROM items WHERE kind = 'plan'")?;
        let plans = plans
            .query_map([], |row| Ok((row.get(0)?, row.get(1)?)))?
            .collect::<Result<Vec<(String, String)>, _>>()?;
        for (id, content) in plans {
            let mut plan: Value = serde_json::from_str(&content).unwrap();
            let plan = plan.as_object_mut().unwrap();
            let how = plan.remove("approach").unwrap();
            plan.insert("how".into(), how);
            for step in plan["steps"].as_array_mut().unwrap() {
                *step = json!({"text": step.take(), "done": false});
            }
            transaction.execute(
                "UPDATE items SET content = ?2 WHERE id = ?1",
                [id, json!(plan).to_string()],
            )?;
        }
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

    /// Every item with all that is kept of it: its content, and its other columns as one text.
    fn items(connection: &Connection) -> Vec<(String, Value)> {
        let mut rows = connection
            .prepare(
                "SELECT json_array(number, id, workspace_id, project_id, folder_id, place, revision, kind, title,
                                   created_at, updated_at), content
                   FROM items ORDER BY number",
            )
            .unwrap();
        let items = rows
            .query_map([], |row| Ok((row.get(0)?, row.get::<_, String>(1)?)))
            .unwrap();
        items
            .map(Result::unwrap)
            .map(|(rest, content)| (rest, serde_json::from_str(&content).unwrap()))
            .collect()
    }

    #[test]
    fn should_move_an_old_record_to_a_new_shape_with_all_that_was_written_in_it() {
        let folder = data_folder();
        let old = items(&at(&folder, FILE_NAME));
        let decisions =
            json!([{"title": "Send receipts later", "why": "They are slow", "insteadOf": ""}]);
        assert_eq!(
            old[0].1,
            json!({"kind": "plan", "goal": "Nobody waits", "approach": "", "decisions": decisions,
                "steps": ["Keep the connection warm", "Measure"], "openQuestions": "Which bank?"})
        );

        let new = items(&open(folder.path(), &[RESHAPE_PLANS]).unwrap());

        assert_eq!(
            new[0].1,
            json!({"kind": "plan", "goal": "Nobody waits", "how": "", "decisions": decisions,
                "steps": [{"text": "Keep the connection warm", "done": false}, {"text": "Measure", "done": false}],
                "openQuestions": "Which bank?"})
        );
        assert_eq!(new[0].0, old[0].0, "its name, its place and its times stay");
        assert_eq!(new[1..], old[1..], "and so does every other item");
        assert_eq!(new.len(), 3);
        assert_eq!(items(&at(&folder, COPY)), old, "the copy has the old shape");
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
            let connection = open(folder.path(), &[]).expect("the older Strander opens it");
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
