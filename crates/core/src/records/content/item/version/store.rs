use rusqlite::{OptionalExtension, Row, Transaction, params};
use time::{Duration, OffsetDateTime};

use super::{DocumentAt, Version, VersionOrigin, VersionText, Versions};
use crate::foundation::values::{Id, Line, Text};
use crate::records::RecordError;
use crate::records::content::item::store::{item_at, put};
use crate::records::content::item::{Content, Item, ItemKind, kind_of};
use crate::records::database::changes::{Actor, AppName, Record};
use crate::records::database::columns::{Json, Moment};
use crate::records::database::{Store, Writing};
use crate::records::people::id_of;
use crate::records::places::place::Place;

/// What an app writes within this time after its last change is still the same version.
const ONE_VERSION: Duration = Duration::minutes(10);

/// Every version without its text, with the app that wrote it.
const VERSIONS: &str = "SELECT version, app, origin, name, is_new, versions.at
     FROM versions JOIN people ON people.id = author_id";

type DocumentText = Text<50_000>;

impl Store {
    pub(super) fn list_versions(&self, at: DocumentAt) -> Result<Versions, RecordError> {
        self.read_place(at.workspace, at.project, |transaction, place| {
            check_document(transaction, place, at.id)?;
            list(transaction, at.id)
        })
    }

    pub(super) fn read_version(
        &self,
        at: DocumentAt,
        number: u32,
    ) -> Result<VersionText, RecordError> {
        self.read_place(at.workspace, at.project, |transaction, place| {
            check_document(transaction, place, at.id)?;
            let text = text_of(transaction, at.id, number)?;
            Ok(VersionText { number, text })
        })
    }

    pub(super) fn save_version(
        &self,
        at: DocumentAt,
        revision: u32,
        name: Option<Line<120>>,
    ) -> Result<Versions, RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            let item = item_at(transaction, place, at.id, revision)?;
            let text = text_in(&item).ok_or(RecordError::NoDocument)?;
            let now = OffsetDateTime::now_utc();
            let after = match last(transaction, at.id)? {
                Some((last, said)) if said == *text => {
                    let Some(name) = name.filter(|_| last.app.as_ref() == transaction.actor.app())
                    else {
                        return list(transaction, at.id);
                    };
                    transaction.execute(
                        "UPDATE versions SET name = ?3 WHERE item_id = ?1 AND version = ?2",
                        params![at.id, last.number, name],
                    )?;
                    Version {
                        name: Some(name),
                        ..last
                    }
                }
                last => {
                    let version = Version {
                        number: last.map_or(1, |(last, _)| last.number + 1),
                        app: transaction.actor.app().cloned(),
                        origin: VersionOrigin::Saved,
                        name,
                        is_new: false,
                        at: now,
                    };
                    insert(transaction, at.id, transaction.actor, &version, text)?;
                    version
                }
            };
            place
                .begin(transaction, now)?
                .created(Record::Version, at.id, &after)?;
            list(transaction, at.id)
        })
    }

    pub(super) fn go_back_to_version(
        &self,
        at: DocumentAt,
        revision: u32,
        number: u32,
    ) -> Result<Item, RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            let item = item_at(transaction, place, at.id, revision)?;
            let text = text_in(&item).ok_or(RecordError::NoDocument)?;
            let said = text_of(transaction, at.id, number)?;
            if said == *text {
                return Ok(item);
            }
            let mut details = item.details.clone();
            if let Content::Document(document) = &mut details.content {
                document.text = said.clone();
            }
            let next = keep_typed(transaction, &item, text)?;
            let now = OffsetDateTime::now_utc();
            let version = Version {
                number: next,
                app: transaction.actor.app().cloned(),
                origin: VersionOrigin::Back { to: number },
                name: None,
                is_new: false,
                at: now,
            };
            insert(transaction, at.id, transaction.actor, &version, &said)?;
            see_all(transaction, at.id, next)?;
            let operation = place.begin(transaction, now)?.of_several();
            put(transaction, &operation, item, details)
        })
    }

    pub(super) fn note_versions_seen(
        &self,
        at: DocumentAt,
        number: u32,
    ) -> Result<(), RecordError> {
        self.write_place(at.workspace, at.project, |transaction, place| {
            check_document(transaction, place, at.id)?;
            // It changes nothing that anybody wrote, so no operation tells of it.
            Ok(see_all(transaction, at.id, number)?)
        })
    }
}

/// Makes the first version of a document that an app created, which is what it says from the start.
pub(in crate::records::content::item) fn begin(
    transaction: &Writing<'_>,
    item: &Item,
) -> Result<(), RecordError> {
    let (Some(app), Some(text)) = (transaction.actor.app(), text_in(item)) else {
        return Ok(());
    };
    let version = written(1, app.clone(), item.created_at);
    Ok(insert(
        transaction,
        item.id,
        transaction.actor,
        &version,
        text,
    )?)
}

/// Makes what an app changed in a document a version, or puts it into the one that the app is still at.
pub(in crate::records::content::item) fn follow(
    transaction: &Writing<'_>,
    before: &Item,
    after: &Item,
) -> Result<(), RecordError> {
    let (Some(app), Some(was), Some(is)) =
        (transaction.actor.app(), text_in(before), text_in(after))
    else {
        return Ok(());
    };
    if was == is {
        return Ok(());
    }
    let (id, now) = (after.id, after.updated_at);
    if let Some((last, said)) = last(transaction, id)?
        && last.origin == VersionOrigin::Written
        && last.app.as_ref() == Some(app)
        && said == *was
        && !commented_since(transaction, id, last.at)?
        // A clock that was set back makes a version of its own.
        && (Duration::ZERO..ONE_VERSION).contains(&(now - last.at))
    {
        let took_all_back =
            last.number > 1 && text_of(transaction, id, last.number - 1).ok().as_ref() == Some(is);
        if took_all_back {
            transaction.execute(
                "DELETE FROM versions WHERE item_id = ?1 AND version = ?2",
                params![id, last.number],
            )?;
        } else {
            transaction.execute(
                "UPDATE versions SET text = ?3, at = ?4, is_new = ?5 WHERE item_id = ?1 AND version = ?2",
                params![id, last.number, is, Moment(now), last.number > 1],
            )?;
        }
        return Ok(());
    }
    let number = keep_typed(transaction, before, was)?;
    let version = written(number, app.clone(), now);
    Ok(insert(transaction, id, transaction.actor, &version, is)?)
}

/// Whether the person wrote in a comment of the document since then, so that an app goes on with something else.
fn commented_since(
    transaction: &Transaction<'_>,
    item: Id,
    since: OffsetDateTime,
) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached(
            "SELECT EXISTS (SELECT 1 FROM document_comments WHERE item_id = ?1 AND person_at > ?2)",
        )?
        .query_row(params![item, Moment(since)], |row| row.get(0))
}

/// The number of the last version, or nothing when there is none.
pub(in crate::records::content::item) fn last_number(
    transaction: &Transaction<'_>,
    item: Id,
) -> rusqlite::Result<Option<u32>> {
    transaction
        .prepare_cached("SELECT max(version) FROM versions WHERE item_id = ?1")?
        .query_row([item], |row| row.get(0))
}

/// What an app wrote. The first version is the whole document, which Activity tells of already.
fn written(number: u32, app: AppName, at: OffsetDateTime) -> Version {
    Version {
        number,
        app: Some(app),
        origin: VersionOrigin::Written,
        name: None,
        is_new: number > 1,
        at,
    }
}

/// Makes what a document says a version of the person, when none says it yet, and gives the number of the next one. An empty
/// document that has none gets none.
fn keep_typed(
    transaction: &Writing<'_>,
    item: &Item,
    text: &DocumentText,
) -> Result<u32, RecordError> {
    let number = match last(transaction, item.id)? {
        Some((last, said)) if said == *text => return Ok(last.number + 1),
        Some((last, _)) => last.number + 1,
        None if text.as_str().is_empty() => return Ok(1),
        None => 1,
    };
    let version = Version {
        number,
        app: None,
        origin: VersionOrigin::Typed,
        name: None,
        is_new: false,
        at: item.updated_at,
    };
    insert(transaction, item.id, &Actor::Person, &version, text)?;
    Ok(number + 1)
}

/// What a document says, or nothing for any other item.
fn text_in(item: &Item) -> Option<&DocumentText> {
    match &item.details.content {
        Content::Document(document) => Some(&document.text),
        _ => None,
    }
}

pub(in crate::records::content::item) fn check_document(
    transaction: &Transaction<'_>,
    at: Place,
    id: Id,
) -> Result<(), RecordError> {
    match kind_of(transaction, at, id)? {
        ItemKind::Document => Ok(()),
        _ => Err(RecordError::NoDocument),
    }
}

fn list(transaction: &Transaction<'_>, item: Id) -> Result<Versions, RecordError> {
    let versions = transaction
        .prepare_cached(&format!(
            "{VERSIONS} WHERE item_id = ?1 ORDER BY version DESC"
        ))?
        .query_map([item], version_of)?
        .collect::<Result<_, _>>()?;
    let is_typed_since = transaction
        .prepare_cached(
            "SELECT content ->> '$.text' IS NOT (SELECT text FROM versions WHERE item_id = items.id
               ORDER BY version DESC LIMIT 1) FROM items WHERE id = ?1",
        )?
        .query_row([item], |row| row.get(0))?;
    Ok(Versions {
        versions,
        is_typed_since,
    })
}

/// The last version of a document, with its text.
fn last(
    transaction: &Transaction<'_>,
    item: Id,
) -> rusqlite::Result<Option<(Version, DocumentText)>> {
    let version = transaction
        .prepare_cached(&format!(
            "{VERSIONS} WHERE item_id = ?1 ORDER BY version DESC LIMIT 1"
        ))?
        .query_row([item], version_of)
        .optional()?;
    let Some(version) = version else {
        return Ok(None);
    };
    let text = (find_text(transaction, item, version.number)?)
        .ok_or(rusqlite::Error::QueryReturnedNoRows)?;
    Ok(Some((version, text)))
}

fn text_of(
    transaction: &Transaction<'_>,
    item: Id,
    number: u32,
) -> Result<DocumentText, RecordError> {
    find_text(transaction, item, number)?.ok_or(RecordError::VersionNotFound)
}

fn find_text(
    transaction: &Transaction<'_>,
    item: Id,
    number: u32,
) -> rusqlite::Result<Option<DocumentText>> {
    transaction
        .prepare_cached("SELECT text FROM versions WHERE item_id = ?1 AND version = ?2")?
        .query_row(params![item, number], |row| row.get(0))
        .optional()
}

fn version_of(row: &Row<'_>) -> rusqlite::Result<Version> {
    let (Json(origin), Moment(at)) = (row.get("origin")?, row.get("at")?);
    Ok(Version {
        number: row.get("version")?,
        app: row.get("app")?,
        origin,
        name: row.get("name")?,
        is_new: row.get("is_new")?,
        at,
    })
}

fn insert(
    transaction: &Transaction<'_>,
    item: Id,
    author: &Actor,
    version: &Version,
    text: &DocumentText,
) -> rusqlite::Result<()> {
    transaction.execute(
        "INSERT INTO versions (item_id, version, author_id, origin, name, is_new, at, text)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            item,
            version.number,
            id_of(transaction, author, version.at)?,
            Json(version.origin),
            version.name,
            version.is_new,
            Moment(version.at),
            text
        ],
    )?;
    Ok(())
}

/// The versions until `number` are not new any more.
fn see_all(transaction: &Transaction<'_>, item: Id, number: u32) -> rusqlite::Result<()> {
    transaction.execute(
        "UPDATE versions SET is_new = 0 WHERE item_id = ?1 AND version <= ?2",
        params![item, number],
    )?;
    Ok(())
}

/// Deletes every version of an item that is deleted.
pub(in crate::records::content::item) fn remove_all_of(
    transaction: &Transaction<'_>,
    item: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM versions WHERE item_id = ?1")?
        .execute([item])?;
    Ok(())
}
