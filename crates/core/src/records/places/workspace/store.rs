use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{LastSaved, MOST_WORKSPACES, Workspace};
use crate::foundation::values::{Id, Line};
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::Moment;
use crate::records::places::ai_access;

impl Store {
    /// Refuses a workspace that is not there, and for an app one in which nothing is open to it.
    pub(in crate::records) fn check_workspace(
        &self,
        transaction: &Transaction<'_>,
        id: Id,
    ) -> Result<(), RecordError> {
        check(transaction, id)?;
        if self.is_for_ai() && !ai_access::has_open(transaction, id)? {
            return Err(RecordError::WorkspaceNotFound);
        }
        Ok(())
    }

    pub(super) fn list_workspaces(&self) -> Result<Vec<Workspace>, RecordError> {
        self.read(|transaction| {
            let mut all: Vec<Workspace> = transaction
                .prepare_cached("SELECT * FROM workspaces ORDER BY is_personal DESC, number")?
                .query_map([], workspace_of)?
                .collect::<Result<_, _>>()?;
            if self.is_for_ai() {
                let mut seen = Vec::new();
                for workspace in all {
                    if ai_access::has_open(transaction, workspace.id)? {
                        seen.push(workspace);
                    }
                }
                all = seen;
            }
            Ok(all)
        })
    }

    pub(super) fn create_workspace(
        &self,
        id: Id,
        name: Line<80>,
        initials: Option<Line<2>>,
    ) -> Result<Workspace, RecordError> {
        self.write(|transaction| {
            if let Some(workspace) = find(transaction, id)? {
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
                initials,
                is_personal: false,
                created_at: now,
                updated_at: now,
            };
            insert(transaction, &workspace)?;
            if ai_access::opens_new(transaction)? {
                ai_access::open(transaction, id)?;
            }
            Operation::begin(transaction, id, None, now)?.created(
                Record::Workspace,
                id,
                &workspace,
            )?;
            Ok(workspace)
        })
    }

    pub(super) fn change_workspace(
        &self,
        id: Id,
        revision: u32,
        name: Line<80>,
        initials: Option<Line<2>>,
    ) -> Result<Workspace, RecordError> {
        self.write(|transaction| {
            let before = find(transaction, id)?.ok_or(RecordError::WorkspaceNotFound)?;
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
                initials,
                updated_at: now,
                ..before.clone()
            };
            transaction.execute(
                "UPDATE workspaces SET revision = ?2, name = ?3, initials = ?4, updated_at = ?5 WHERE id = ?1",
                params![id, after.revision, after.name, after.initials, Moment(now)],
            )?;
            let operation = Operation::begin(transaction, id, None, now)?;
            operation.changed(Record::Workspace, id, &before, &after)?;
            Ok(after)
        })
    }

    pub(super) fn last_saved(&self, workspace: Id) -> Result<LastSaved, RecordError> {
        self.read(|transaction| {
            self.check_workspace(transaction, workspace)?;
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
}

/// Keeps that something in `workspace` was saved.
pub(in crate::records) fn note_saved(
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

pub(in crate::records) fn check(transaction: &Transaction<'_>, id: Id) -> Result<(), RecordError> {
    match find(transaction, id)? {
        Some(_) => Ok(()),
        None => Err(RecordError::WorkspaceNotFound),
    }
}

/// Makes Personal in a new database.
pub(in crate::records) fn begin_personal(transaction: &Transaction<'_>) -> Result<(), RecordError> {
    let now = OffsetDateTime::now_utc();
    let personal = Workspace {
        id: Id::new(),
        revision: 1,
        name: Line::parse("Personal").expect("it breaks no rule"),
        initials: None,
        is_personal: true,
        created_at: now,
        updated_at: now,
    };
    Ok(insert(transaction, &personal)?)
}

/// Refuses any workspace but Personal, for what is there alone.
pub(in crate::records) fn check_personal(
    transaction: &Transaction<'_>,
    id: Id,
) -> Result<(), RecordError> {
    match find(transaction, id)? {
        Some(workspace) if workspace.is_personal => Ok(()),
        Some(_) => Err(RecordError::ItemElsewhere),
        None => Err(RecordError::WorkspaceNotFound),
    }
}

fn find(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<Option<Workspace>> {
    transaction
        .prepare_cached("SELECT * FROM workspaces WHERE id = ?1")?
        .query_row([id], workspace_of)
        .optional()
}

fn insert(transaction: &Transaction<'_>, workspace: &Workspace) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO workspaces (id, revision, name, initials, created_at, updated_at, is_personal)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            workspace.id,
            workspace.revision,
            workspace.name,
            workspace.initials,
            Moment(workspace.created_at),
            Moment(workspace.updated_at),
            workspace.is_personal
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
        initials: row.get("initials")?,
        is_personal: row.get("is_personal")?,
        created_at,
        updated_at,
    })
}
