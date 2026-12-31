use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{Codebase, MOST_CODEBASES};
use crate::foundation::values::{GitHubRepository, Id};
use crate::records::RecordError;
use crate::records::code::folder_on_mac::FolderOnMac;
use crate::records::database::Store;
use crate::records::database::changes::Record;
use crate::records::database::columns::Moment;

impl Store {
    pub(super) fn list_codebases(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<Codebase>, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            of_project(transaction, project)
        })
    }

    pub(super) fn read_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<Codebase, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            find(transaction, project, id)?.ok_or(RecordError::CodebaseNotFound)
        })
    }

    pub(super) fn link_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        folder: FolderOnMac,
    ) -> Result<Codebase, RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            let others = of_project(transaction, project)?;
            if let Some(codebase) = others.iter().find(|codebase| codebase.id == id) {
                return Ok(codebase.clone());
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM codebases WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::CodebaseNotFound);
            }
            if others.iter().any(|codebase| codebase.folder == folder) {
                return Err(RecordError::CodebaseLinked);
            }
            if others.len() >= MOST_CODEBASES {
                return Err(RecordError::TooManyCodebases);
            }
            let codebase = Codebase {
                id,
                folder,
                created_at: OffsetDateTime::now_utc(),
                reads_worktrees: false,
                pull_requests_of: None,
            };
            transaction.execute(
                "INSERT INTO codebases (id, project_id, folder, created_at) VALUES (?1, ?2, ?3, ?4)",
                params![id, project, codebase.folder, Moment(codebase.created_at)],
            )?;
            at.begin(transaction, codebase.created_at)?
                .created(Record::Codebase, id, &codebase)?;
            Ok(codebase)
        })
    }

    pub(super) fn allow_worktrees(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        is_allowed: bool,
    ) -> Result<Codebase, RecordError> {
        self.change_codebase(workspace, project, id, |codebase| {
            codebase.reads_worktrees = is_allowed;
        })
    }

    /// Changes what Strander may read of a codebase.
    fn change_codebase(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        change: impl FnOnce(&mut Codebase),
    ) -> Result<Codebase, RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            let before = find(transaction, project, id)?.ok_or(RecordError::CodebaseNotFound)?;
            let mut after = before.clone();
            change(&mut after);
            if after == before {
                return Ok(before);
            }
            transaction.execute(
                "UPDATE codebases SET reads_worktrees = ?2, pull_requests_of = ?3 WHERE id = ?1",
                params![id, after.reads_worktrees, after.pull_requests_of],
            )?;
            at.begin(transaction, OffsetDateTime::now_utc())?.changed(
                Record::Codebase,
                id,
                &before,
                &after,
            )?;
            Ok(after)
        })
    }

    pub(super) fn allow_pull_requests(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        of: Option<GitHubRepository>,
    ) -> Result<Codebase, RecordError> {
        self.change_codebase(workspace, project, id, |codebase| {
            codebase.pull_requests_of = of;
        })
    }
}

fn of_project(transaction: &Transaction<'_>, project: Id) -> Result<Vec<Codebase>, RecordError> {
    let mut all = transaction
        .prepare_cached("SELECT * FROM codebases WHERE project_id = ?1 ORDER BY number")?;
    let codebases = all.query_map([project], codebase_of)?;
    Ok(codebases.collect::<Result<_, _>>()?)
}

pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    project: Id,
    id: Id,
) -> rusqlite::Result<Option<Codebase>> {
    transaction
        .prepare_cached("SELECT * FROM codebases WHERE project_id = ?1 AND id = ?2")?
        .query_row([project, id], codebase_of)
        .optional()
}

fn codebase_of(row: &Row<'_>) -> rusqlite::Result<Codebase> {
    let Moment(created_at) = row.get("created_at")?;
    Ok(Codebase {
        id: row.get("id")?,
        folder: row.get("folder")?,
        created_at,
        reads_worktrees: row.get("reads_worktrees")?,
        pull_requests_of: row.get("pull_requests_of")?,
    })
}

/// Whether `folder` is linked to `project` as a codebase.
pub(in crate::records) fn has_folder(
    transaction: &Transaction<'_>,
    project: Id,
    folder: &FolderOnMac,
) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached("SELECT 1 FROM codebases WHERE project_id = ?1 AND folder = ?2")?
        .exists(params![project, folder])
}

pub(in crate::records) fn check(
    transaction: &Transaction<'_>,
    project: Id,
    codebase: Id,
) -> Result<(), RecordError> {
    let is_there = transaction
        .prepare_cached("SELECT 1 FROM codebases WHERE project_id = ?1 AND id = ?2")?
        .exists([project, codebase])?;
    is_there.then_some(()).ok_or(RecordError::CodebaseNotFound)
}

/// Forgets a codebase, of which nothing else says anything any more.
pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM codebases WHERE id = ?1")?
        .execute([id])?;
    Ok(())
}

/// The codebases of a project.
pub(in crate::records) fn ids_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<Vec<Id>> {
    transaction
        .prepare_cached("SELECT id FROM codebases WHERE project_id = ?1")?
        .query_map([project], |row| row.get(0))?
        .collect()
}
