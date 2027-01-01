use rusqlite::{Transaction, params};
use time::OffsetDateTime;

use super::{MOST_PINS, Pin, PinPage};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::Operation;
use crate::records::database::columns::Word;
use crate::records::places::ai_access;
use crate::records::places::place::Place;

/// Everything that is pinned, with where it is.
const PINS: &str = "SELECT pins.number, is_on_home, workspace_id, project_id, items.id, kind, title
       FROM pins JOIN items ON items.id = item_id
     UNION ALL SELECT pins.number, is_on_home, workspace_id, project_id, trackers.id, 'tracker', name
       FROM pins JOIN trackers ON trackers.id = tracker_id";

impl Store {
    pub(super) fn list_pins(
        &self,
        workspace: Id,
        project: Option<Id>,
    ) -> Result<Vec<Pin>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            let mut pins = on_page(transaction, at)?;
            if self.is_for_ai() {
                // Home has pins of its projects too.
                let mut open = Vec::new();
                for pin in pins {
                    if ai_access::is_open(transaction, workspace, pin.project_id)? {
                        open.push(pin);
                    }
                }
                pins = open;
            }
            Ok(pins)
        })
    }

    pub(super) fn set_pin(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        page: PinPage,
        is_pinned: bool,
    ) -> Result<(), RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            if !is_pinned && !has(transaction, id, page)? {
                return Ok(());
            }
            let column = column_of(transaction, at, id)?;
            if has(transaction, id, page)? == is_pinned {
                return Ok(());
            }
            let operation = at.begin(transaction, OffsetDateTime::now_utc())?;
            set(transaction, &operation, at, (column, id), page, is_pinned)
        })
    }
}

/// What is on the home page of a project, or on Home without one, in the order in which it was pinned.
fn on_page(transaction: &Transaction<'_>, at: Place) -> Result<Vec<Pin>, RecordError> {
    let mut pins = transaction.prepare_cached(&format!(
        "SELECT * FROM ({PINS}) WHERE workspace_id = ?1 AND is_on_home = ?2
         AND (?2 OR project_id = ?3) ORDER BY number"
    ))?;
    let pins = pins.query_map(
        params![at.workspace, at.project.is_none(), at.project],
        |row| {
            Ok(Pin {
                id: row.get("id")?,
                project_id: row.get("project_id")?,
                kind: row.get("kind").map(|Word(kind)| kind)?,
                title: row.get("title")?,
            })
        },
    )?;
    Ok(pins.collect::<Result<_, _>>()?)
}

/// Pins what is not pinned there, or takes a pin away.
pub(in crate::records) fn set(
    transaction: &Transaction<'_>,
    operation: &Operation<'_>,
    at: Place,
    (column, id): (&str, Id),
    page: PinPage,
    is_pinned: bool,
) -> Result<(), RecordError> {
    let is_on_home = page == PinPage::Home;
    let changed = if is_pinned {
        let page = Place {
            project: match page {
                PinPage::Home => None,
                PinPage::Project => Some(at.project.ok_or(RecordError::ProjectNotFound)?),
            },
            ..at
        };
        if on_page(transaction, page)?.len() >= MOST_PINS {
            return Err(RecordError::TooManyPins);
        }
        transaction.execute(
            &format!(
                "INSERT INTO pins ({column}, is_on_home) VALUES (?1, ?2) ON CONFLICT DO NOTHING"
            ),
            params![id, is_on_home],
        )?
    } else {
        transaction.execute(
            &format!("DELETE FROM pins WHERE {column} = ?1 AND is_on_home = ?2"),
            params![id, is_on_home],
        )?
    };
    if changed == 0 {
        return Err(RecordError::ChangedSince);
    }
    operation.pinned(id, &page, is_pinned)
}

fn has(transaction: &Transaction<'_>, id: Id, page: PinPage) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached(
            "SELECT 1 FROM pins WHERE (item_id = ?1 OR tracker_id = ?1) AND is_on_home = ?2",
        )?
        .exists(params![id, page == PinPage::Home])
}

/// The column of the pins for what `id` is: an item or a tracker of that place.
pub(in crate::records) fn column_of(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> Result<&'static str, RecordError> {
    for (table, column) in [("items", "item_id"), ("trackers", "tracker_id")] {
        let is_there = transaction
            .prepare_cached(&format!(
                "SELECT 1 FROM {table} WHERE id = ?1 AND workspace_id = ?2 AND project_id IS ?3"
            ))?
            .exists(params![id, at.workspace, at.project])?;
        if is_there {
            return Ok(column);
        }
    }
    Err(RecordError::ItemNotFound)
}

/// Takes every pin of an item or of a tracker away.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    id: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM pins WHERE item_id = ?1 OR tracker_id = ?1")?
        .execute([id])?;
    Ok(())
}

/// Takes the pins of an item away that is in another project from now on, or in another workspace.
pub(in crate::records) fn leave(
    transaction: &Transaction<'_>,
    item: Id,
    is_elsewhere: bool,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM pins WHERE item_id = ?1 AND (?2 OR NOT is_on_home)")?
        .execute(params![item, is_elsewhere])?;
    Ok(())
}
