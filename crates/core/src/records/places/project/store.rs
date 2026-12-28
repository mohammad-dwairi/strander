use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{Colour, MOST_PROJECTS, Project, ProjectDetails};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::{Moment, Word};
use crate::records::places::workspace;

impl Store {
    pub(super) fn list_projects(&self, workspace: Id) -> Result<Vec<Project>, RecordError> {
        self.read(|transaction| {
            workspace::check(transaction, workspace)?;
            let mut all = transaction
                .prepare_cached("SELECT * FROM projects WHERE workspace_id = ?1 ORDER BY number")?;
            let projects = all.query_map([workspace], project_of)?;
            Ok(projects.collect::<Result<_, _>>()?)
        })
    }

    pub(super) fn create_project(
        &self,
        workspace: Id,
        id: Id,
        details: ProjectDetails,
    ) -> Result<Project, RecordError> {
        self.write(|transaction| {
            workspace::check(transaction, workspace)?;
            if let Some(project) = find(transaction, id)? {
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
            insert(transaction, &project)?;
            let operation = Operation::begin(transaction, workspace, Some(id), now)?;
            operation.created(Record::Project, id, &project)?;
            Ok(project)
        })
    }

    pub(super) fn change_project(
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
}

/// Writes a project, which has its new revision already.
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    project: &Project,
) -> rusqlite::Result<()> {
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

/// The project `id`, in whatever workspace it is.
pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<Option<Project>> {
    transaction
        .prepare_cached("SELECT * FROM projects WHERE id = ?1")?
        .query_row([id], project_of)
        .optional()
}

/// The project `id` of `workspace`, when it is at `revision`.
pub(in crate::records) fn project_at(
    transaction: &Transaction<'_>,
    workspace: Id,
    id: Id,
    revision: u32,
) -> Result<Project, RecordError> {
    workspace::check(transaction, workspace)?;
    let project = find(transaction, id)?
        .filter(|project| project.workspace_id == workspace)
        .ok_or(RecordError::ProjectNotFound)?;
    if project.revision == revision {
        Ok(project)
    } else {
        Err(RecordError::ProjectChanged)
    }
}

pub(in crate::records) fn insert(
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

/// Deletes a project in which nothing is any more.
pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM projects WHERE id = ?1")?
        .execute([id])?;
    Ok(())
}
