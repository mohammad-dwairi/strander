use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{LinkedFolder, MOST_LINKED_FOLDERS};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::code::codebase;
use crate::records::code::folder_on_mac::FolderOnMac;
use crate::records::database::Store;
use crate::records::database::changes::Record;
use crate::records::database::columns::Moment;

impl Store {
    pub(super) fn list_linked_folders(
        &self,
        workspace: Id,
        project: Id,
    ) -> Result<Vec<LinkedFolder>, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            of_project(transaction, project)
        })
    }

    pub(super) fn read_linked_folder(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<LinkedFolder, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            find(transaction, project, id)?.ok_or(RecordError::LinkedFolderNotFound)
        })
    }

    pub(super) fn read_folder_on_mac(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
    ) -> Result<FolderOnMac, RecordError> {
        self.read_place(workspace, Some(project), |transaction, _| {
            if let Some(linked) = find(transaction, project, id)? {
                return Ok(linked.folder);
            }
            let codebase = codebase::find(transaction, project, id)?;
            Ok(codebase.ok_or(RecordError::CodebaseNotFound)?.folder)
        })
    }

    pub(super) fn link_folder(
        &self,
        workspace: Id,
        project: Id,
        id: Id,
        folder: FolderOnMac,
    ) -> Result<LinkedFolder, RecordError> {
        self.write_place(workspace, Some(project), |transaction, at| {
            let others = of_project(transaction, project)?;
            if let Some(linked) = others.iter().find(|linked| linked.id == id) {
                return Ok(linked.clone());
            }
            let is_elsewhere = transaction
                .prepare_cached("SELECT 1 FROM linked_folders WHERE id = ?1")?
                .exists([id])?;
            if is_elsewhere {
                return Err(RecordError::LinkedFolderNotFound);
            }
            if others.iter().any(|linked| linked.folder == folder)
                || codebase::has_folder(transaction, project, &folder)?
            {
                return Err(RecordError::CodebaseLinked);
            }
            if others.len() >= MOST_LINKED_FOLDERS {
                return Err(RecordError::TooManyLinkedFolders);
            }
            let linked = LinkedFolder {
                id,
                folder,
                created_at: OffsetDateTime::now_utc(),
            };
            transaction.execute(
                "INSERT INTO linked_folders (id, project_id, folder, created_at) VALUES (?1, ?2, ?3, ?4)",
                params![id, project, linked.folder, Moment(linked.created_at)],
            )?;
            at.begin(transaction, linked.created_at)?
                .created(Record::LinkedFolder, id, &linked)?;
            Ok(linked)
        })
    }
}

fn of_project(
    transaction: &Transaction<'_>,
    project: Id,
) -> Result<Vec<LinkedFolder>, RecordError> {
    let mut all = transaction
        .prepare_cached("SELECT * FROM linked_folders WHERE project_id = ?1 ORDER BY number")?;
    let folders = all.query_map([project], linked_folder_of)?;
    Ok(folders.collect::<Result<_, _>>()?)
}

pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    project: Id,
    id: Id,
) -> rusqlite::Result<Option<LinkedFolder>> {
    transaction
        .prepare_cached("SELECT * FROM linked_folders WHERE project_id = ?1 AND id = ?2")?
        .query_row([project, id], linked_folder_of)
        .optional()
}

fn linked_folder_of(row: &Row<'_>) -> rusqlite::Result<LinkedFolder> {
    let Moment(created_at) = row.get("created_at")?;
    Ok(LinkedFolder {
        id: row.get("id")?,
        folder: row.get("folder")?,
        created_at,
    })
}

pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM linked_folders WHERE id = ?1")?
        .execute([id])?;
    Ok(())
}

/// Forgets every linked folder of a project.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM linked_folders WHERE project_id = ?1")?
        .execute([project])?;
    Ok(())
}
