use rusqlite::{Transaction, params};
use time::OffsetDateTime;

use super::Destination;
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::content::folder::{MOST_FOLDERS, check_name, folders};
use crate::records::content::item::MOST_ITEMS;
use crate::records::content::order::place_for;
use crate::records::content::{folder, item, link, order};
use crate::records::database::Store;
use crate::records::database::changes::{FarSpot, Record, follow};
use crate::records::home::pin;
use crate::records::places::place::Place;
use crate::records::places::workspace::{check_personal, note_saved};
use crate::records::tracker::ticket;

impl Store {
    pub(super) fn move_elsewhere(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        to: Destination,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, from| {
            let into = Place::find(transaction, to.workspace_id, to.project_id)?;
            if into == from {
                return Err(RecordError::AlreadyThere);
            }
            folder::check(transaction, into, to.folder_id)?;
            let item = item::find(transaction, from, id)?;
            let (record, was_in) = match &item {
                Some(item) => {
                    let is_personal = check_personal(transaction, into.workspace).is_ok();
                    if !(item.details.content.kind()).is_in(into.project, is_personal) {
                        return Err(RecordError::ItemElsewhere);
                    }
                    (Record::Item, item.folder_id)
                }
                None => {
                    let all = folders(transaction, from)?;
                    let folder = folder::find(&all, id).map_err(|_| RecordError::ItemNotFound)?;
                    let there = folders(transaction, into)?;
                    check_name(&there, id, to.folder_id, &folder.name)?;
                    (Record::Folder, folder.parent_id)
                }
            };
            let moved = with_all_in_it(transaction, id)?;
            check_room(transaction, into, &moved)?;

            let first = place_for(transaction, into, to.folder_id, None)?;
            for (place, (_, moved)) in (first..).zip(&moved) {
                order::bring(transaction, into, *moved, place)?;
            }
            order::put(transaction, id, to.folder_id)?;
            let ids: Vec<_> = moved.iter().map(|(_, id)| *id).collect();
            leave(transaction, from, into, &ids)?;

            let now = OffsetDateTime::now_utc();
            note_saved(transaction, from.workspace, now)?;
            let spot = |at: Place, folder_id| FarSpot {
                workspace_id: at.workspace,
                project_id: at.project,
                folder_id,
            };
            into.begin(transaction, now)?.moved(
                record,
                id,
                spot(from, was_in),
                spot(into, to.folder_id),
            )
        })
    }
}

/// The item or the folder `id` with all that is in it at any depth, in the order that these have. Each says whether it is a
/// folder.
fn with_all_in_it(transaction: &Transaction<'_>, id: Id) -> rusqlite::Result<Vec<(bool, Id)>> {
    transaction
        .prepare_cached(
            "WITH RECURSIVE inside (id) AS (SELECT id FROM folders WHERE id = ?1
               UNION SELECT folders.id FROM folders JOIN inside ON parent_id = inside.id)
             SELECT 1, id, place FROM folders WHERE id IN (SELECT id FROM inside)
             UNION ALL SELECT 0, id, place FROM items
             WHERE id = ?1 OR folder_id IN (SELECT id FROM inside)
             ORDER BY 3",
        )?
        .query_map([id], |row| Ok((row.get(0)?, row.get(1)?)))?
        .collect()
}

fn check_room(
    transaction: &Transaction<'_>,
    into: Place,
    moved: &[(bool, Id)],
) -> Result<(), RecordError> {
    let folders = moved.iter().filter(|(is_folder, _)| *is_folder).count();
    for (table, coming, most, full) in [
        (
            "folders",
            folders,
            MOST_FOLDERS,
            RecordError::TooManyFolders,
        ),
        (
            "items",
            moved.len() - folders,
            MOST_ITEMS,
            RecordError::TooManyItems,
        ),
    ] {
        let there: usize = transaction.query_row(
            &format!("SELECT count(*) FROM {table} WHERE workspace_id = ?1 AND project_id IS ?2"),
            params![into.workspace, into.project],
            |row| row.get(0),
        )?;
        if coming > 0 && there + coming > most {
            return Err(full);
        }
    }
    Ok(())
}

/// Takes away what holds within one place alone, the links and the pins, and lets what was done to these records follow them, so
/// that nobody who has only the old place is told of them any more.
fn leave(
    transaction: &Transaction<'_>,
    from: Place,
    into: Place,
    ids: &[Id],
) -> Result<(), RecordError> {
    link::remove_out_of(transaction, ids)?;
    for id in ids {
        ticket::link::remove_all_to(transaction, *id)?;
        pin::leave(transaction, *id, from.workspace != into.workspace)?;
    }
    follow(transaction, ids, into.workspace, into.project)?;
    Ok(())
}
