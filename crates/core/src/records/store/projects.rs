//! The workspaces and their projects.

use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::Store;
use super::changes::{Operation, Record};
use super::columns::{Moment, Word};
use crate::records::{
    Colour, LastSaved, MOST_PROJECTS, MOST_WORKSPACES, Project, ProjectDetails, RecordError,
    Workspace,
};
use crate::values::{Id, Line};

impl Store {
    pub(in crate::records) fn list_workspaces(&self) -> Result<Vec<Workspace>, RecordError> {
        self.read(|transaction| {
            let mut all = transaction.prepare_cached(
                "SELECT * FROM workspaces WHERE NOT (is_personal AND ?1) ORDER BY is_personal DESC, number",
            )?;
            let workspaces = all.query_map([self.is_without_personal], workspace_of)?;
            Ok(workspaces.collect::<Result<_, _>>()?)
        })
    }

    pub(in crate::records) fn create_workspace(
        &self,
        id: Id,
        name: Line<80>,
    ) -> Result<Workspace, RecordError> {
        self.write(|transaction| {
            if let Some(workspace) = find_workspace(transaction, id)? {
                return Ok(workspace);
            }
            let count: usize = transaction.query_row(
                "SELECT count(*) FROM workspaces WHERE NOT is_personal",
                [],
                |row| row.get(0),
            )?;
            if count >= MOST_WORKSPACES {
                return Err(RecordError::TooManyWorkspaces);
            }
            let now = OffsetDateTime::now_utc();
            let workspace = Workspace {
                id,
                revision: 1,
                name,
                is_personal: false,
                created_at: now,
                updated_at: now,
            };
            insert_workspace(transaction, &workspace, None)?;
            Operation::begin(transaction, id, None, now)?.created(
                Record::Workspace,
                id,
                &workspace,
            )?;
            Ok(workspace)
        })
    }

    pub(in crate::records) fn change_workspace(
        &self,
        id: Id,
        revision: u32,
        name: Line<80>,
    ) -> Result<Workspace, RecordError> {
        self.write(|transaction| {
            let before = find_workspace(transaction, id)?.ok_or(RecordError::WorkspaceNotFound)?;
            if before.is_personal {
                return Err(RecordError::PersonalStays);
            }
            if before.revision != revision {
                return Err(RecordError::WorkspaceChanged);
            }
            let now = OffsetDateTime::now_utc();
            let after = Workspace {
                revision: revision + 1,
                name,
                updated_at: now,
                ..before.clone()
            };
            transaction.execute(
                "UPDATE workspaces SET revision = ?2, name = ?3, updated_at = ?4 WHERE id = ?1",
                params![id, after.revision, after.name, Moment(now)],
            )?;
            let operation = Operation::begin(transaction, id, None, now)?;
            operation.changed(Record::Workspace, id, &before, &after)?;
            Ok(after)
        })
    }

    pub(in crate::records) fn last_saved(&self, workspace: Id) -> Result<LastSaved, RecordError> {
        self.read(|transaction| {
            let saved: Option<Option<Moment>> = transaction
                .query_row(
                    "SELECT saved_at FROM workspaces WHERE id = ?1",
                    [workspace],
                    |row| row.get(0),
                )
                .optional()?;
            let at = saved.ok_or(RecordError::WorkspaceNotFound)?;
            Ok(LastSaved {
                at: at.map(|Moment(at)| at),
            })
        })
    }

    pub(in crate::records) fn list_projects(
        &self,
        workspace: Id,
    ) -> Result<Vec<Project>, RecordError> {
        self.read(|transaction| {
            check_workspace(transaction, workspace)?;
            let mut all = transaction
                .prepare_cached("SELECT * FROM projects WHERE workspace_id = ?1 ORDER BY number")?;
            let projects = all.query_map([workspace], project_of)?;
            Ok(projects.collect::<Result<_, _>>()?)
        })
    }

    pub(in crate::records) fn create_project(
        &self,
        workspace: Id,
        id: Id,
        details: ProjectDetails,
    ) -> Result<Project, RecordError> {
        self.write(|transaction| {
            check_workspace(transaction, workspace)?;
            if let Some(project) = find_project(transaction, id)? {
                // The project of another workspace is never told of.
                return if project.workspace_id == workspace {
                    Ok(project)
                } else {
                    Err(RecordError::ProjectNotFound)
                };
            }
            let count: usize = transaction
                .prepare_cached("SELECT count(*) FROM projects WHERE workspace_id = ?1")?
                .query_row([workspace], |row| row.get(0))?;
            if count >= MOST_PROJECTS {
                return Err(RecordError::TooManyProjects);
            }
            let now = OffsetDateTime::now_utc();
            let project = Project {
                id,
                workspace_id: workspace,
                revision: 1,
                colour: Colour::FIRST,
                details,
                created_at: now,
                updated_at: now,
            };
            insert_project(transaction, &project)?;
            let operation = Operation::begin(transaction, workspace, Some(id), now)?;
            operation.created(Record::Project, id, &project)?;
            Ok(project)
        })
    }

    pub(in crate::records) fn change_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
        details: ProjectDetails,
        colour: Colour,
    ) -> Result<Project, RecordError> {
        self.write(|transaction| {
            let before = project_at(transaction, workspace, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let after = Project {
                revision: revision + 1,
                colour,
                details,
                updated_at: now,
                ..before.clone()
            };
            save(transaction, &after)?;
            let operation = Operation::begin(transaction, workspace, Some(id), now)?;
            operation.changed(Record::Project, id, &before, &after)?;
            Ok(after)
        })
    }

    pub(in crate::records) fn delete_project(
        &self,
        workspace: Id,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write(|transaction| {
            project_at(transaction, workspace, id, revision)?;
            let now = OffsetDateTime::now_utc();
            let operation = Operation::begin(transaction, workspace, Some(id), now)?;
            delete(transaction, &operation, id)
        })
    }
}

/// Writes a project, which has its new revision already.
pub(super) fn save(transaction: &Transaction<'_>, project: &Project) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE projects SET revision = ?2, name = ?3, description = ?4, updated_at = ?5, colour = ?6 WHERE id = ?1",
        params![
            project.id,
            project.revision,
            project.details.name,
            project.details.description,
            Moment(project.updated_at),
            Word(project.colour),
        ],
    )?;
    Ok(())
}

/// Deletes a project with all that is in it, and what the changes say of it.
pub(super) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    super::trackers::delete_all_of(transaction, id)?;
    for statement in [
        // Both items of a link are in one project.
        "DELETE FROM links WHERE one IN (SELECT id FROM items WHERE project_id = ?1)",
        "DELETE FROM pins WHERE item_id IN (SELECT id FROM items WHERE project_id = ?1)",
        "DELETE FROM items WHERE project_id = ?1",
        "DELETE FROM folders WHERE project_id = ?1",
        "DELETE FROM review_comments WHERE review_id IN (SELECT reviews.id FROM reviews
           JOIN codebases ON codebases.id = codebase_id WHERE project_id = ?1)",
        "DELETE FROM reviews WHERE codebase_id IN (SELECT id FROM codebases WHERE project_id = ?1)",
        "DELETE FROM codebases WHERE project_id = ?1",
        "DELETE FROM announcements WHERE project_id = ?1",
        "DELETE FROM projects WHERE id = ?1",
    ] {
        transaction.execute(statement, [id])?;
    }
    operation.deleted_project(id)
}

/// Keeps that something in `workspace` was saved.
pub(super) fn note_saved(
    transaction: &Transaction<'_>,
    workspace: Id,
    at: OffsetDateTime,
) -> Result<(), RecordError> {
    transaction.execute(
        "UPDATE workspaces SET saved_at = ?2 WHERE id = ?1",
        params![workspace, Moment(at)],
    )?;
    Ok(())
}

pub(super) fn check_workspace(transaction: &Transaction<'_>, id: Id) -> Result<(), RecordError> {
    match find_workspace(transaction, id)? {
        Some(_) => Ok(()),
        None => Err(RecordError::WorkspaceNotFound),
    }
}

/// The workspace Personal, which is always there.
pub(super) fn personal(transaction: &Transaction<'_>) -> rusqlite::Result<Id> {
    transaction
        .prepare_cached("SELECT id FROM workspaces WHERE is_personal")?
        .query_row([], |row| row.get(0))
}

/// Refuses any workspace but Personal, for what is there alone.
pub(super) fn check_personal(transaction: &Transaction<'_>, id: Id) -> Result<(), RecordError> {
    match find_workspace(transaction, id)? {
        Some(workspace) if workspace.is_personal => Ok(()),
        Some(_) => Err(RecordError::ItemElsewhere),
        None => Err(RecordError::WorkspaceNotFound),
    }
}

fn find_workspace(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<Option<Workspace>> {
    transaction
        .prepare_cached("SELECT * FROM workspaces WHERE id = ?1")?
        .query_row([id], workspace_of)
        .optional()
}

/// The project `id`, in whatever workspace it is.
pub(super) fn find_project(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<Project>> {
    transaction
        .prepare_cached("SELECT * FROM projects WHERE id = ?1")?
        .query_row([id], project_of)
        .optional()
}

/// The project `id` of `workspace`, when it is at `revision`.
fn project_at(
    transaction: &Transaction<'_>,
    workspace: Id,
    id: Id,
    revision: u32,
) -> Result<Project, RecordError> {
    check_workspace(transaction, workspace)?;
    let project = find_project(transaction, id)?
        .filter(|project| project.workspace_id == workspace)
        .ok_or(RecordError::ProjectNotFound)?;
    if project.revision == revision {
        Ok(project)
    } else {
        Err(RecordError::ProjectChanged)
    }
}

pub(super) fn insert_workspace(
    transaction: &Transaction<'_>,
    workspace: &Workspace,
    saved_at: Option<OffsetDateTime>,
) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO workspaces (id, revision, name, created_at, updated_at, saved_at, is_personal)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            workspace.id,
            workspace.revision,
            workspace.name,
            Moment(workspace.created_at),
            Moment(workspace.updated_at),
            saved_at.map(Moment),
            workspace.is_personal
        ],
    )?;
    Ok(())
}

pub(super) fn insert_project(
    transaction: &Transaction<'_>,
    project: &Project,
) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO projects
         (id, workspace_id, revision, colour, name, description, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            project.id,
            project.workspace_id,
            project.revision,
            Word(project.colour),
            project.details.name,
            project.details.description,
            Moment(project.created_at),
            Moment(project.updated_at)
        ],
    )?;
    Ok(())
}

fn workspace_of(row: &Row<'_>) -> rusqlite::Result<Workspace> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    Ok(Workspace {
        id: row.get("id")?,
        revision: row.get("revision")?,
        name: row.get("name")?,
        is_personal: row.get("is_personal")?,
        created_at,
        updated_at,
    })
}

fn project_of(row: &Row<'_>) -> rusqlite::Result<Project> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    let Word(colour) = row.get("colour")?;
    Ok(Project {
        id: row.get("id")?,
        workspace_id: row.get("workspace_id")?,
        revision: row.get("revision")?,
        colour,
        details: ProjectDetails {
            name: row.get("name")?,
            description: row.get("description")?,
        },
        created_at,
        updated_at,
    })
}
