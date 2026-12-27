-- Everything a person keeps, in the last version of the database. `number` is the order in which records of a kind were
-- made. A moment is in nanoseconds since 1970, in UTC. A `project_id` of null is the workspace itself.

CREATE TABLE workspaces (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  revision INTEGER NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  -- When something in it was last saved, but for its name and its projects' details. Null when nothing ever was.
  saved_at INTEGER
) STRICT;

CREATE TABLE projects (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  revision INTEGER NOT NULL,
  colour TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX projects_by_workspace ON projects (workspace_id);

CREATE TABLE folders (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  project_id TEXT REFERENCES projects (id),
  parent_id TEXT REFERENCES folders (id),
  place INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX folders_by_place ON folders (workspace_id, project_id);
CREATE INDEX folders_by_parent ON folders (parent_id);
CREATE INDEX folders_by_project ON folders (project_id);

CREATE TABLE items (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  project_id TEXT REFERENCES projects (id),
  folder_id TEXT REFERENCES folders (id),
  place INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  -- The sections of its kind as JSON. The last column, so that a list reads past no text.
  content TEXT NOT NULL
) STRICT;
CREATE INDEX items_by_place ON items (workspace_id, project_id);
CREATE INDEX items_by_change ON items (workspace_id, updated_at);
CREATE INDEX items_by_folder ON items (folder_id);
CREATE INDEX items_by_project ON items (project_id);

-- A link has no direction, so each pair stands here in one order alone.
CREATE TABLE links (
  number INTEGER PRIMARY KEY,
  one TEXT NOT NULL REFERENCES items (id),
  other TEXT NOT NULL REFERENCES items (id),
  UNIQUE (one, other),
  CHECK (one < other)
) STRICT;
CREATE INDEX links_by_other ON links (other);

CREATE TABLE reminders (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  revision INTEGER NOT NULL,
  text TEXT NOT NULL,
  day TEXT NOT NULL,
  done_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX reminders_by_workspace ON reminders (workspace_id);

-- A folder with code that is linked to a project, as its whole path on this Mac.
CREATE TABLE codebases (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  project_id TEXT NOT NULL REFERENCES projects (id),
  folder TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (project_id, folder)
) STRICT;

-- One thing that somebody did, with all that it changed. An id is never given twice, and a later operation has a higher
-- one, so whoever has read up to an id finds everything since.
CREATE TABLE operations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id TEXT NOT NULL,
  -- Who did it. Today only `person`.
  actor TEXT NOT NULL,
  -- When the first and the last of the saves that it holds were made.
  began_at INTEGER NOT NULL,
  at INTEGER NOT NULL
) STRICT;

CREATE TABLE changes (
  number INTEGER PRIMARY KEY,
  operation_id INTEGER NOT NULL REFERENCES operations (id) ON DELETE CASCADE,
  -- The project that the record is in, or is.
  project_id TEXT,
  -- `workspace`, `project`, `folder`, `item`, `link`, `reminder` or `codebase`.
  record TEXT NOT NULL,
  -- For a link the first of its two items. Null for the top level, whose order can change.
  record_id TEXT,
  -- `create`, `change`, `move`, `sort` or `delete`.
  action TEXT NOT NULL,
  -- What was and what is, as JSON, whose shape the action gives. Null where there is nothing, and once the record was
  -- deleted for good.
  before TEXT,
  after TEXT
) STRICT;
CREATE INDEX changes_by_operation ON changes (operation_id);
CREATE INDEX changes_by_record ON changes (record_id, record);
CREATE INDEX changes_by_project ON changes (project_id);
