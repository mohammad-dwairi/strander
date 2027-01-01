use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{Colour, MOST_PROJECTS, Project, ProjectDetails};
use crate::foundation::values::{Id, Text};
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::{Moment, Word};
use crate::records::places::{ai_access, workspace};

impl Store {
    /// Refuses an app what is closed to AI, as if it were not there: a project, or without one what belongs to none.
    pub(in crate::records) fn check_open(
        &self,
        transaction: &Transaction<'_>,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<(), RecordError> {
        if !self.is_for_ai() || ai_access::is_open(transaction, workspace, project)? {
            return Ok(());
        }
        Err(match project {
            Some(_) => RecordError::ProjectNotFound,
            None => RecordError::WorkspaceNotFound,
        })
    }

    pub(super) fn list_projects(&self, workspace: Id) -> Result<Vec<Project>, RecordError> {
        self.read(|transaction| {
            self.check_workspace(transaction, workspace)?;
            let mut all = transaction.prepare_cached(
                "SELECT * FROM projects WHERE workspace_id = ?1
                 AND (NOT ?2 OR id IN (SELECT id FROM open_to_ai)) ORDER BY number",
            )?;
            let projects = all.query_map(params![workspace, self.is_for_ai()], project_of)?;
            Ok(projects.collect::<Result<_, _>>()?)
        })
    }

    pub(super) fn create_project(
        &self,
        workspace: Id,
        id: Id,
        details: ProjectDetails,
        colour: Colour,
        is_open_to_ai: Option<bool>,
    ) -> Result<Project, RecordError> {
        self.write(|transaction| {
            self.check_workspace(transaction, workspace)?;
            if let Some(project) = find(transaction, id)? {
                // The project of another workspace is never told of.
                return if project.workspace_id == workspace {
                    self.check_open(transaction, workspace, Some(id))?;
                    Ok(project)
                } else {
                    Err(RecordError::ProjectNotFound)
                };
            }
            let is_open = match is_open_to_ai {
                Some(is_open) => is_open,
                None => {
                    ai_access::opens_new(transaction)?
                        && workspace::check_personal(transaction, workspace).is_err()
                }
            };
            self.check_instructions(&Text::default(), &details)?;
            // An app would lose it at once, and the person would have one that nobody asked for.
            if self.is_for_ai() && !is_open {
                return Err(RecordError::ClosedToAi);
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
                colour,
                details,
                created_at: now,
                updated_at: now,
            };
            insert(transaction, &project)?;
            if is_open {
                ai_access::open(transaction, id)?;
            }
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
            self.check_open(transaction, workspace, Some(id))?;
            let before = project_at(transaction, workspace, id, revision)?;
            self.check_instructions(&before.details.instructions, &details)?;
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

    /// Every app is told to follow the instructions, so none writes them for the others.
    fn check_instructions(
        &self,
        before: &Text<1000>,
        after: &ProjectDetails,
    ) -> Result<(), RecordError> {
        match self.is_for_ai() && after.instructions != *before {
            true => Err(RecordError::OnlyPersonInstructs),
            false => Ok(()),
        }
    }
}

/// Writes a project, which has its new revision already.
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    project: &Project,
) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE projects SET revision = ?2, name = ?3, description = ?4, updated_at = ?5, colour = ?6,
         instructions = ?7 WHERE id = ?1",
        params![
            project.id,
            project.revision,
            project.details.name,
            project.details.description,
            Moment(project.updated_at),
            Word(project.colour),
            project.details.instructions,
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

fn insert(transaction: &Transaction<'_>, project: &Project) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO projects
         (id, workspace_id, revision, colour, name, description, instructions, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            project.id,
            project.workspace_id,
            project.revision,
            Word(project.colour),
            project.details.name,
            project.details.description,
            project.details.instructions,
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
            instructions: row.get("instructions")?,
        },
        created_at,
        updated_at,
    })
}

/// Deletes a project in which nothing is any more.
pub(in crate::records) fn remove(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<()> {
    ai_access::close(transaction, id)?;
    transaction
        .prepare_cached("DELETE FROM projects WHERE id = ?1")?
        .execute([id])?;
    Ok(())
}
