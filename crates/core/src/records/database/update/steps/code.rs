use rusqlite::Transaction;

use crate::records::RecordError;

/// A project can have codebases from now on. One from before has none.
pub(in crate::records::database::update) fn know_codebases(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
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

/// Strander can read the worktrees of a codebase from now on, once the person lets it. Nobody did before.
pub(in crate::records::database::update) fn know_worktrees(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
    transaction.execute_batch(
        "ALTER TABLE codebases ADD COLUMN reads_worktrees INTEGER NOT NULL DEFAULT 0",
    )?;
    Ok(())
}

/// Strander can read the pull requests of a codebase from now on, once the person turns it on. Nobody did before.
pub(in crate::records::database::update) fn know_pull_requests(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
    transaction.execute_batch("ALTER TABLE codebases ADD COLUMN pull_requests_of TEXT")?;
    Ok(())
}

/// What a person wants to say of a pull request is kept from now on. Nothing was before.
pub(in crate::records::database::update) fn know_reviews(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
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
