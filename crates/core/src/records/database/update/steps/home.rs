use rusqlite::Transaction;

use crate::records::RecordError;

/// A project and a workspace can have announcements from now on. Those from before have none.
pub(in crate::records::database::update) fn know_announcements(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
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
pub(in crate::records::database::update) fn know_pins(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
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

/// A reminder can have a time from now on. One from before has its day alone.
pub(in crate::records::database::update) fn know_times(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
    transaction.execute_batch("ALTER TABLE reminders ADD COLUMN time TEXT")?;
    Ok(())
}
