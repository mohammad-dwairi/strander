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
    drop_plans, know_announcements, know_apps, know_attachments, know_canvases, know_codebases,
    know_diagrams, know_looks, know_more_colours, know_pages, know_pages_of_html, know_personal,
    know_pins, know_pull_requests, know_pull_requests_of_tickets, know_reviews, know_times,
    know_trackers, know_widths, know_worktrees, let_documents_be_presented,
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
    drop_plans,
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

#[cfg(test)]
mod tests {
    use std::path::PathBuf;

    use rusqlite::TransactionBehavior;
    use serde_json::{Value, json};
    use tempfile::TempDir;

    use super::super::opening::version;
    use super::super::{Hooks, opening};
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

    /// Opens it without anybody who keeps files beside it.
    fn open(data_folder: &Path, steps: &[Step]) -> Result<Connection, RecordError> {
        let hooks = Hooks {
            before_open: |_| {},
            fill_new: |_, _| Ok(()),
            opened: |_| {},
            changed: |_, _| {},
        };
        opening::open(data_folder, steps, hooks)
    }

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

    /// Beside the scratch and the reminders of every fixture there is a scratch in a second workspace here, and the first one is
    /// linked to a page beside it.
    #[test]
    fn should_bring_scratches_and_reminders_to_personal_and_leave_everything_else() {
        let folder = tempfile::tempdir().unwrap();
        fs::copy(fixture(18), folder.path().join(FILE_NAME)).unwrap();
        let old = at(&folder, FILE_NAME);
        old.execute_batch(
            "INSERT INTO items (id, workspace_id, place, revision, kind, title, created_at, updated_at, content)
               SELECT replace(id, '00d', '0ff'), (SELECT id FROM workspaces WHERE name = 'Private'), 1, 1, kind,
                 'scratch9', created_at, updated_at, content FROM items WHERE kind = 'scratch';
             INSERT INTO links (one, other) SELECT min(id), max(id) FROM items
               WHERE kind = 'scratch' AND title = 'scratch1' OR kind = 'page';
             UPDATE operations SET at = unixepoch() * 1000000000;",
        )
        .unwrap();
        let count = |database: &Connection, of: &str| -> i64 {
            (database.query_row(&format!("SELECT count(*) FROM {of}"), [], |row| row.get(0)))
                .unwrap()
        };
        let (links, done) = (count(&old, "links"), count(&old, "operations"));
        let elsewhere = "items WHERE kind <> 'scratch'";
        let others = count(&old, elsewhere);
        drop(old);

        // Up to the last one before plans went.
        let new = open(folder.path(), &STEPS[..20]).unwrap();

        let of_personal = |of: &str| {
            count(
                &new,
                &format!("{of} workspace_id = (SELECT id FROM workspaces WHERE is_personal)"),
            )
        };
        assert_eq!(names(&new), ["Acme", "Private", "Personal"]);
        assert_eq!(of_personal("items WHERE kind = 'scratch' AND"), 2);
        assert_eq!(count(&new, "items WHERE kind = 'scratch'"), 2);
        assert_eq!(of_personal("reminders WHERE"), count(&new, "reminders"));
        assert_eq!(of_personal(&format!("{elsewhere} AND")), 0);
        assert_eq!(count(&new, elsewhere), others);
        let order: String = (new.query_row(
            "SELECT group_concat(place || title, ' ' ORDER BY place) FROM items WHERE kind = 'scratch'",
            [],
            |row| row.get(0),
        ))
        .unwrap();
        assert_eq!(order, "1scratch1 2scratch9");
        assert_eq!(count(&new, "links"), links - 1);
        assert_eq!(count(&new, "operations"), done);
        let strangers = "changes JOIN operations ON operations.id = operation_id
             WHERE (record = 'reminder' OR record_id IN (SELECT id FROM items WHERE kind = 'scratch')) AND";
        assert_eq!(
            of_personal(strangers),
            count(&new, strangers.trim_end_matches(" AND"))
        );
        assert!(of_personal(strangers) > 0);
        assert_eq!(of_personal(&strangers.replace("WHERE (", "WHERE NOT (")), 0);
    }

    /// The plan of every fixture is linked to a document and to a ticket. Here it is pinned too, and an app took another one back.
    #[test]
    fn should_delete_plans_with_all_that_leads_to_them_and_leave_everything_else() {
        let folder = tempfile::tempdir().unwrap();
        fs::copy(fixture(21), folder.path().join(FILE_NAME)).unwrap();
        let old = at(&folder, FILE_NAME);
        let one = |database: &Connection, sql: &str| -> i64 {
            database.query_row(sql, [], |row| row.get(0)).unwrap()
        };
        old.execute_batch(
            r#"INSERT INTO pins (item_id, is_on_home) SELECT id, 1 FROM items WHERE kind = 'plan';
               INSERT INTO changes (operation_id, record, record_id, action, after)
                 SELECT max(id), 'item', 'gone', 'delete', '{"kind":"plan"}' FROM operations;
               UPDATE operations SET at = unixepoch() * 1000000000;"#,
        )
        .unwrap();
        let plan: String = (old.query_row("SELECT id FROM items WHERE kind = 'plan'", [], |row| {
            row.get(0)
        }))
        .unwrap();
        let said = format!(
            "SELECT count(*) FROM changes WHERE record = 'item' AND coalesce(before, after) IS NOT NULL
             AND (record_id = '{plan}' OR record_id = 'gone')"
        );
        assert!(one(&old, &said) >= 2);
        let rest: Vec<_> = (items(&old).into_iter())
            .filter(|(_, content)| content["kind"] != "plan")
            .collect();
        let pins = one(&old, "SELECT count(*) FROM pins");
        drop(old);

        let new = open(folder.path(), STEPS).unwrap();

        assert_eq!(items(&new), rest, "every other item is as it was");
        assert_eq!(one(&new, &said), 0);
        assert_eq!(one(&new, "SELECT count(*) FROM links"), 0);
        assert_eq!(one(&new, "SELECT count(*) FROM ticket_links"), 0);
        assert_eq!(one(&new, "SELECT count(*) FROM pins"), pins - 1);
        let copied = one(
            &at(&folder, COPY),
            "SELECT count(*) FROM items WHERE kind = 'plan'",
        );
        assert_eq!(copied, 1, "the copy from before still has it");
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

    /// `tests/records/database/versions.rs` reads what is in them.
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
