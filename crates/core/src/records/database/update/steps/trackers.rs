use rusqlite::Transaction;

use crate::records::RecordError;

/// A ticket can have files attached from now on. One from before has none.
pub(in crate::records::database::update) fn know_attachments(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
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

/// A ticket can be linked to pull requests from now on. None was before.
pub(in crate::records::database::update) fn know_pull_requests_of_tickets(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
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

/// A project can have trackers from now on. One from before has none.
pub(in crate::records::database::update) fn know_trackers(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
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
