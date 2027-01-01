use rusqlite::{ToSql, Transaction};
use time::OffsetDateTime;

use super::{AiAccess, PlaceForAi, PlaceToOpen};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::Operation;

/// Whether the place of a row is open, for a query that has its `workspace_id` and its `project_id`.
pub(in crate::records) const OPEN: &str =
    "coalesce(project_id, workspace_id) IN (SELECT id FROM open_to_ai)";

/// What stands among the open places for the projects that are created later.
const NEW: &str = "new";

impl Store {
    pub(super) fn read_ai_access(&self) -> Result<AiAccess, RecordError> {
        self.read(read)
    }

    pub(super) fn open_to_ai(
        &self,
        places: &[PlaceToOpen],
        is_open: bool,
    ) -> Result<AiAccess, RecordError> {
        self.check_person()?;
        self.write(|transaction| {
            let now = OffsetDateTime::now_utc();
            let before = read(transaction)?;
            for place in places {
                let (workspace, project) = (place.workspace_id, place.project_id);
                let found = (before.places.iter())
                    .find(|one| (one.workspace_id, one.project_id) == (workspace, project));
                let found = found.ok_or(match project {
                    Some(_) => RecordError::ProjectNotFound,
                    None => RecordError::WorkspaceNotFound,
                })?;
                if found.is_open == is_open {
                    continue;
                }
                let id = project.unwrap_or(workspace);
                set(transaction, id, is_open)?;
                Operation::begin(transaction, workspace, project, now)?
                    .opened_to_ai(id, is_open)?;
            }
            read(transaction)
        })
    }

    pub(super) fn open_new_to_ai(&self, is_open: bool) -> Result<AiAccess, RecordError> {
        self.check_person()?;
        self.write(|transaction| {
            set(transaction, NEW, is_open)?;
            read(transaction)
        })
    }

    /// The person alone says what is open.
    fn check_person(&self) -> Result<(), RecordError> {
        match self.is_for_ai() {
            true => Err(RecordError::ClosedToAi),
            false => Ok(()),
        }
    }
}

fn read(transaction: &Transaction<'_>) -> Result<AiAccess, RecordError> {
    let mut places = transaction.prepare_cached(
        "SELECT workspaces.id, NULL, workspaces.id IN (SELECT id FROM open_to_ai), workspaces.number AS workspace, 0 AS project
           FROM workspaces
         UNION ALL SELECT workspace_id, projects.id, projects.id IN (SELECT id FROM open_to_ai), workspaces.number, projects.number
           FROM projects JOIN workspaces ON workspaces.id = workspace_id
         ORDER BY workspace, project",
    )?;
    let places = places.query_map([], |row| {
        Ok(PlaceForAi {
            workspace_id: row.get(0)?,
            project_id: row.get(1)?,
            is_open: row.get(2)?,
        })
    })?;
    Ok(AiAccess {
        opens_new: opens_new(transaction)?,
        places: places.collect::<Result<_, _>>()?,
    })
}

pub(in crate::records) fn is_open(
    transaction: &Transaction<'_>,
    workspace: Id,
    project: Option<Id>,
) -> rusqlite::Result<bool> {
    has(transaction, project.unwrap_or(workspace))
}

/// Whether the projects that are created later are open.
pub(in crate::records) fn opens_new(transaction: &Transaction<'_>) -> rusqlite::Result<bool> {
    has(transaction, NEW)
}

/// Whether anything of a workspace is open, so that an app may know that the workspace is there.
pub(in crate::records) fn has_open(
    transaction: &Transaction<'_>,
    workspace: Id,
) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached(
            "SELECT 1 FROM open_to_ai
             WHERE id = ?1 OR id IN (SELECT id FROM projects WHERE workspace_id = ?1)",
        )?
        .exists([workspace])
}

/// Opens the project or the workspace itself that has just been made, as a part of making it.
pub(in crate::records) fn open(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    set(transaction, id, true)
}

/// Forgets a project that is gone.
pub(in crate::records) fn close(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    set(transaction, id, false)
}

fn has(transaction: &Transaction<'_>, id: impl ToSql) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached("SELECT 1 FROM open_to_ai WHERE id = ?1")?
        .exists([id])
}

fn set(transaction: &Transaction<'_>, id: impl ToSql, is_open: bool) -> rusqlite::Result<()> {
    let sql = match is_open {
        true => "INSERT INTO open_to_ai (id) VALUES (?1) ON CONFLICT DO NOTHING",
        false => "DELETE FROM open_to_ai WHERE id = ?1",
    };
    transaction.prepare_cached(sql)?.execute([id])?;
    Ok(())
}
