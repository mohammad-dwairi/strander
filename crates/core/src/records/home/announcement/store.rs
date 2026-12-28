use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::OffsetDateTime;

use super::{Announcement, AnnouncementDetails, MOST_ANNOUNCEMENTS};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Operation, Record};
use crate::records::database::columns::Moment;
use crate::records::people::who_writes;
use crate::records::places::place::Place;
use crate::records::places::workspace::check_personal;

/// The app of the author is with the people.
const ANNOUNCEMENTS: &str =
    "SELECT announcements.*, people.app FROM announcements JOIN people ON people.id = author_id";

impl Store {
    pub(super) fn list_announcements(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Announcement>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            let mut all = transaction.prepare_cached(&format!(
                "{ANNOUNCEMENTS} WHERE workspace_id = ?1 AND project_id IS ?2 ORDER BY announcements.number DESC"
            ))?;
            let all = all.query_map(params![at.workspace, at.project], announcement_of)?;
            Ok(all.collect::<Result<_, _>>()?)
        })
    }

    pub(super) fn create_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        details: AnnouncementDetails,
    ) -> Result<Announcement, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            if is_anywhere(transaction, id)? {
                // One of another place is never told of.
                return find(transaction, at, id);
            }
            // Nobody else reads the home page of Personal.
            if project.is_none() && check_personal(transaction, workspace).is_ok() {
                return Err(RecordError::AnnouncementElsewhere);
            }
            let count: usize = transaction.query_row(
                "SELECT count(*) FROM announcements WHERE workspace_id = ?1 AND project_id IS ?2",
                params![at.workspace, at.project],
                |row| row.get(0),
            )?;
            if count >= MOST_ANNOUNCEMENTS {
                return Err(RecordError::TooManyAnnouncements);
            }
            let now = OffsetDateTime::now_utc();
            let announcement = Announcement {
                id,
                revision: 1,
                details,
                author_id: who_writes(transaction, now)?,
                author_app: transaction.actor.app().cloned(),
                created_at: now,
                updated_at: now,
            };
            transaction.execute(
                "INSERT INTO announcements
                 (id, workspace_id, project_id, revision, title, text, author_id, created_at, updated_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8)",
                params![
                    id,
                    at.workspace,
                    at.project,
                    announcement.revision,
                    announcement.details.title,
                    announcement.details.text,
                    announcement.author_id,
                    Moment(now)
                ],
            )?;
            let operation = at.begin(transaction, now)?;
            operation.created(Record::Announcement, id, &announcement)?;
            Ok(announcement)
        })
    }

    pub(super) fn change_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
        details: AnnouncementDetails,
    ) -> Result<Announcement, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            let before = find_at(transaction, at, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            save(transaction, &operation, before, details)
        })
    }

    pub(super) fn delete_announcement(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        revision: u32,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            find_at(transaction, at, id, revision)?;
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            delete(transaction, &operation, id)
        })
    }
}

/// Writes what an announcement says from now on.
pub(in crate::records) fn save(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    before: Announcement,
    details: AnnouncementDetails,
) -> Result<Announcement, RecordError> {
    let after = Announcement {
        revision: before.revision + 1,
        details,
        updated_at: operation.at,
        ..before.clone()
    };
    transaction.execute(
        "UPDATE announcements SET revision = ?2, title = ?3, text = ?4, updated_at = ?5 WHERE id = ?1",
        params![
            after.id,
            after.revision,
            after.details.title,
            after.details.text,
            Moment(after.updated_at)
        ],
    )?;
    operation.changed(Record::Announcement, after.id, &before, &after)?;
    Ok(after)
}

pub(in crate::records) fn delete(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    id: Id,
) -> Result<(), RecordError> {
    transaction.execute("DELETE FROM announcements WHERE id = ?1", [id])?;
    operation.deleted_for_good(Record::Announcement, id)
}

fn is_anywhere(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached("SELECT 1 FROM announcements WHERE id = ?1")?
        .exists([id])
}

/// The announcement `id` of that place.
pub(in crate::records) fn find(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> Result<Announcement, RecordError> {
    transaction
        .prepare_cached(&format!(
            "{ANNOUNCEMENTS} WHERE announcements.id = ?1 AND workspace_id = ?2 AND project_id IS ?3"
        ))?
        .query_row(params![id, at.workspace, at.project], announcement_of)
        .optional()?
        .ok_or(RecordError::AnnouncementNotFound)
}

/// The same, when it is at `revision`.
fn find_at(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
    revision: u32,
) -> Result<Announcement, RecordError> {
    let announcement = find(transaction, at, id)?;
    if announcement.revision == revision {
        Ok(announcement)
    } else {
        Err(RecordError::AnnouncementChanged)
    }
}

fn announcement_of(row: &Row<'_>) -> rusqlite::Result<Announcement> {
    let (Moment(created_at), Moment(updated_at)) = (row.get("created_at")?, row.get("updated_at")?);
    Ok(Announcement {
        id: row.get("id")?,
        revision: row.get("revision")?,
        details: AnnouncementDetails {
            title: row.get("title")?,
            text: row.get("text")?,
        },
        author_id: row.get("author_id")?,
        author_app: row.get("app")?,
        created_at,
        updated_at,
    })
}

/// Deletes every announcement of a project. What the changes say of them goes with those of the project.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    project: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM announcements WHERE project_id = ?1")?
        .execute([project])?;
    Ok(())
}
