-- Everything a person keeps, in the last version of the database. `number` is the order in which records of a kind were
-- made. A moment is in nanoseconds since 1970, in UTC. A `project_id` of null is the workspace itself.

CREATE TABLE workspaces (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  revision INTEGER NOT NULL,
  name TEXT NOT NULL,
  -- The letters of its badge that the person chose. Null when they come from its name.
  initials TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  -- When something in it was last saved, but for its name and its projects' details. Null when nothing ever was.
  saved_at INTEGER,
  -- Whether it is Personal, which everybody has once.
  is_personal INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE UNIQUE INDEX workspaces_personal ON workspaces (is_personal) WHERE is_personal = 1;

CREATE TABLE projects (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  revision INTEGER NOT NULL,
  colour TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  -- What the person asks of every AI app that works for it.
  instructions TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX projects_by_workspace ON projects (workspace_id);

-- What AI apps can use: the ids of projects, those of workspaces for what belongs to no project there, and `new` for the
-- projects that are created later. What is not here is closed to them.
CREATE TABLE open_to_ai (
  id TEXT PRIMARY KEY
) STRICT, WITHOUT ROWID;
INSERT INTO open_to_ai (id) VALUES ('new');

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
  -- What is written in it as JSON. The last column, so that a list reads past no text.
  content TEXT NOT NULL
) STRICT;
CREATE INDEX items_by_place ON items (workspace_id, project_id);
CREATE INDEX items_by_change ON items (workspace_id, updated_at);
CREATE INDEX items_by_folder ON items (folder_id);
CREATE INDEX items_by_project ON items (project_id);

-- What a document said at each of its versions, which are numbered for themselves. It is a whole copy, so that each is read by itself.
CREATE TABLE versions (
  number INTEGER PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items (id),
  version INTEGER NOT NULL,
  author_id TEXT NOT NULL REFERENCES people (id),
  -- What made it, as JSON.
  origin TEXT NOT NULL,
  name TEXT,
  -- Whether an app wrote it and the person did not look at it yet.
  is_new INTEGER NOT NULL,
  at INTEGER NOT NULL,
  -- The last column, so that a list reads past no text.
  text TEXT NOT NULL,
  UNIQUE (item_id, version)
) STRICT;

-- What the person said about words of a document. An app answers it, and the person alone closes it.
CREATE TABLE document_comments (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  item_id TEXT NOT NULL REFERENCES items (id),
  -- The words that it is about and what stood around them, as JSON, or null for the whole document.
  words TEXT,
  text TEXT NOT NULL,
  -- The last version of the document when it was written.
  version INTEGER,
  is_closed INTEGER NOT NULL,
  -- The first app that read it since the person wrote in it last.
  read_by TEXT,
  read_at INTEGER,
  -- Whether an app answered and the person did not look yet.
  is_new INTEGER NOT NULL,
  at INTEGER NOT NULL,
  -- When the person wrote in it last, or closed it.
  person_at INTEGER NOT NULL
) STRICT;
CREATE INDEX document_comments_by_item ON document_comments (item_id);

CREATE TABLE comment_answers (
  number INTEGER PRIMARY KEY,
  comment_id TEXT NOT NULL REFERENCES document_comments (id),
  author_id TEXT NOT NULL REFERENCES people (id),
  text TEXT,
  -- What an app changed in the document for it, as JSON.
  change TEXT,
  at INTEGER NOT NULL
) STRICT;
CREATE INDEX comment_answers_by_comment ON comment_answers (comment_id);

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
  updated_at INTEGER NOT NULL,
  -- Such as `09:30`, or null when any time of the day will do.
  time TEXT
) STRICT;
CREATE INDEX reminders_by_workspace ON reminders (workspace_id);

-- A folder with code that is linked to a project, as its whole path on this Mac, and whether the person lets Strander read
-- the worktrees of its repository, and which repository's pull requests on GitHub, if any.
CREATE TABLE codebases (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  project_id TEXT NOT NULL REFERENCES projects (id),
  folder TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  reads_worktrees INTEGER NOT NULL DEFAULT 0,
  pull_requests_of TEXT,
  UNIQUE (project_id, folder)
) STRICT;

-- An ordinary folder that is linked to a project, as its whole path on this Mac.
CREATE TABLE linked_folders (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  project_id TEXT NOT NULL REFERENCES projects (id),
  folder TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (project_id, folder)
) STRICT;

-- What the person wants to say of a pull request on GitHub and did not send yet, for each codebase and repository. The first
-- thing that is written makes one.
CREATE TABLE reviews (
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
  -- The lines that it is about, in a file as it is in one commit: `before` the pull request, or `after` it.
  commit_hash TEXT NOT NULL,
  path TEXT NOT NULL,
  side TEXT NOT NULL,
  first_line INTEGER NOT NULL,
  last_line INTEGER NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX review_comments_by_review ON review_comments (review_id);

-- Who writes in Strander: one person, whom the first ticket or comment makes, because there are no accounts, and the apps
-- that they let write here.
CREATE TABLE people (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  -- The name of an app. Null for the person.
  app TEXT,
  created_at INTEGER NOT NULL
) STRICT;

-- What stands at the top of the home page of a project, or of the workspace itself.
CREATE TABLE pinned_notes (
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
CREATE INDEX pinned_notes_by_place ON pinned_notes (workspace_id, project_id);
CREATE INDEX pinned_notes_by_project ON pinned_notes (project_id);

-- What is to be decided in a project, and what was.
CREATE TABLE questions (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  project_id TEXT NOT NULL REFERENCES projects (id),
  revision INTEGER NOT NULL,
  question TEXT NOT NULL,
  context TEXT NOT NULL,
  -- Lists, as JSON: of words, of the answers to choose from, and of the ids of the tickets that wait. One of these can be
  -- deleted by now.
  labels TEXT NOT NULL,
  answers TEXT NOT NULL,
  waiting TEXT NOT NULL,
  -- JSON too. What was decided is null while the question is open.
  suggestion TEXT,
  decision TEXT,
  -- What had been decided before it was opened again, as a list.
  earlier TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES people (id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX questions_by_project ON questions (project_id);

CREATE TABLE trackers (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  workspace_id TEXT NOT NULL REFERENCES workspaces (id),
  project_id TEXT NOT NULL REFERENCES projects (id),
  revision INTEGER NOT NULL,
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  uses_sprints INTEGER NOT NULL,
  -- The number of the next ticket, so that the one of a deleted ticket is never given again.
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
  -- `to-do`, `doing` or `done`.
  meaning TEXT NOT NULL
) STRICT;
CREATE INDEX tracker_columns_by_tracker ON tracker_columns (tracker_id);

CREATE TABLE sprints (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  tracker_id TEXT NOT NULL REFERENCES trackers (id),
  -- The number in its name.
  sprint_number INTEGER NOT NULL,
  revision INTEGER NOT NULL,
  -- The goal and the days, as JSON.
  details TEXT NOT NULL,
  -- `planned`, `running` or `finished`.
  state TEXT NOT NULL,
  -- What was done when it was finished, as JSON.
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
  -- A list, as JSON.
  labels TEXT NOT NULL,
  points INTEGER,
  due TEXT,
  colour TEXT,
  -- Text that is between that of its neighbours, so that a move changes the one that is moved alone.
  place TEXT NOT NULL,
  author_id TEXT NOT NULL REFERENCES people (id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  -- The last column, so that a list reads past no text.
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

-- The files that are attached to a ticket. The bytes of each are in the folder `attachments` beside the database, under its
-- id.
CREATE TABLE attachments (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  ticket_id TEXT NOT NULL REFERENCES tickets (id),
  name TEXT NOT NULL,
  size INTEGER NOT NULL,
  author_id TEXT NOT NULL REFERENCES people (id),
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX attachments_by_ticket ON attachments (ticket_id);

-- The ids of attachments that were deleted and whose file is not gone yet. However one is deleted, it comes in here.
CREATE TABLE deleted_files (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE
) STRICT;
CREATE TRIGGER attachments_deleted AFTER DELETE ON attachments
BEGIN INSERT INTO deleted_files (id) VALUES (OLD.id); END;

-- What is pinned to a home page, an item or a tracker: to Home, or to that of its own project. In the order of the pins.
CREATE TABLE pins (
  number INTEGER PRIMARY KEY,
  item_id TEXT REFERENCES items (id),
  tracker_id TEXT REFERENCES trackers (id),
  is_on_home INTEGER NOT NULL,
  UNIQUE (item_id, is_on_home),
  UNIQUE (tracker_id, is_on_home),
  CHECK ((item_id IS NULL) <> (tracker_id IS NULL))
) STRICT;

-- The items that a ticket is linked to.
CREATE TABLE ticket_links (
  number INTEGER PRIMARY KEY,
  ticket_id TEXT NOT NULL REFERENCES tickets (id),
  item_id TEXT NOT NULL REFERENCES items (id),
  UNIQUE (ticket_id, item_id)
) STRICT;
CREATE INDEX ticket_links_by_item ON ticket_links (item_id);

-- The pull requests on GitHub that a ticket is linked to. What each comes to is asked of GitHub and kept nowhere.
CREATE TABLE ticket_pull_requests (
  number INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  ticket_id TEXT NOT NULL REFERENCES tickets (id),
  codebase_id TEXT NOT NULL REFERENCES codebases (id),
  repository TEXT NOT NULL,
  pull_request INTEGER NOT NULL,
  UNIQUE (ticket_id, codebase_id, repository, pull_request)
) STRICT;
CREATE INDEX ticket_pull_requests_by_codebase ON ticket_pull_requests (codebase_id, repository, pull_request);

-- One thing that somebody did, with all that it changed. An id is never given twice, and a later operation has a higher
-- one, so whoever has read up to an id finds everything since.
CREATE TABLE operations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id TEXT NOT NULL,
  -- Who did it: `person`, or `app:` and the name of an app that the person let use Strander.
  actor TEXT NOT NULL,
  -- When the first and the last of the saves that it holds were made.
  began_at INTEGER NOT NULL,
  at INTEGER NOT NULL,
  -- The operation that this one took back. Null for any other.
  undoes INTEGER
) STRICT;
CREATE INDEX operations_by_undone ON operations (undoes);

CREATE TABLE changes (
  number INTEGER PRIMARY KEY,
  operation_id INTEGER NOT NULL REFERENCES operations (id) ON DELETE CASCADE,
  -- The project that the record is in, or is.
  project_id TEXT,
  -- `workspace`, `project`, `folder`, `item`, `link`, `reminder`, `pinnednote`, `pin`, `question`, `codebase`, `linkedfolder`, `review`, `reviewcomment`, `tracker`, `column`, `sprint`, `ticket`,
  -- `criterion`, `comment`, `attachment`, `reference`, `aiaccess` or `version`.
  record TEXT NOT NULL,
  -- For a link the first of its two items, and for a reference the ticket. Null for the top level, whose order can change.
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
