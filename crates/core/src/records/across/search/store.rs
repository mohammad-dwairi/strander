use rusqlite::{OptionalExtension, Row, Transaction, params};
use serde_json::Value;

use super::words::{Search, texts_of, words_of};
use super::{Found, FoundGroup, FoundKind, FoundRecord, FoundRecords, Whereabouts};
use crate::foundation::values::{Id, Line};
use crate::html_pages;
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::columns::{Json, Word};
use crate::records::places::ai_access::OPEN;
use crate::records::tracker::board::{TrackerAt, TrackerKey};

impl Store {
    pub(super) fn search(&self, text: &Line<200>, most: usize) -> Result<Vec<Found>, RecordError> {
        let words = words_of(text);
        self.read(|transaction| {
            let mut search = Search::new(&words, most, self.is_for_ai());
            look_in_projects(transaction, None, &mut search)?;
            look_in_items(transaction, None, None, &mut search)?;
            look_in_trackers(transaction, None, None, &mut search)?;
            Ok(search.end())
        })
    }

    pub(super) fn search_in(
        &self,
        workspace: Id,
        project: Option<Id>,
        text: &Line<200>,
        most: usize,
    ) -> Result<FoundRecords, RecordError> {
        let words = words_of(text);
        self.read_within(workspace, project, |transaction| {
            // One more than is given says whether there are more.
            let group = |look: &dyn Fn(&mut Search<'_>) -> Result<(), RecordError>| {
                let mut search = Search::new(&words, most + 1, self.is_for_ai());
                look(&mut search)?;
                let mut found = search.end();
                let is_cut = found.len() > most;
                found.truncate(most);
                let records = found.into_iter().map(FoundRecord::from).collect();
                Ok::<_, RecordError>(FoundGroup { records, is_cut })
            };
            let here = Some(workspace);
            Ok(FoundRecords {
                projects: group(&|search| match project {
                    Some(_) => Ok(()),
                    None => look_in_projects(transaction, here, search),
                })?,
                items: group(&|search| look_in_items(transaction, here, project, search))?,
                tickets: group(&|search| look_in_trackers(transaction, here, project, search))?,
            })
        })
    }

    pub(super) fn whereabouts(&self, id: Id) -> Result<Option<Whereabouts>, RecordError> {
        self.read(|transaction| {
            let Some(at) = whereabouts(transaction, id)? else {
                return Ok(None);
            };
            let is_open = self.check_open(transaction, at.workspace(), at.project());
            Ok(is_open.is_ok().then_some(at))
        })
    }

    pub(super) fn look_up(
        &self,
        workspace: Id,
        id: Id,
    ) -> Result<Option<FoundRecord>, RecordError> {
        self.read(|transaction| {
            self.check_workspace(transaction, workspace)?;
            let Some(at) = whereabouts(transaction, id)?.filter(|at| at.workspace() == workspace)
            else {
                return Ok(None);
            };
            self.check_open(transaction, workspace, at.project())?;
            let (title, kind) = named(transaction, at)?;
            Ok(Some(FoundRecord::from(Found {
                at,
                kind,
                title,
                excerpt: None,
            })))
        })
    }

    pub(super) fn tickets_named(
        &self,
        key: &TrackerKey,
        number: u32,
    ) -> Result<Vec<Whereabouts>, RecordError> {
        self.read(|transaction| {
            let tickets = transaction
                .prepare_cached(&format!(
                    "SELECT workspace_id, project_id, trackers.id, tickets.id
                     FROM tickets JOIN trackers ON trackers.id = tracker_id
                     WHERE key = ?1 AND ticket_number = ?2 AND (NOT ?3 OR {OPEN}) ORDER BY tickets.number"
                ))?
                .query_map(params![key, number, self.is_for_ai()], ticket_at)?
                .collect::<Result<_, _>>()?;
            Ok(tickets)
        })
    }
}

fn whereabouts(transaction: &Transaction<'_>, id: Id) -> Result<Option<Whereabouts>, RecordError> {
    let item = transaction
        .prepare_cached("SELECT workspace_id, project_id, id FROM items WHERE id = ?1")?
        .query_row([id], item_at)
        .optional()?;
    if item.is_some() {
        return Ok(item);
    }
    let ticket = transaction
        .prepare_cached(
            "SELECT workspace_id, project_id, trackers.id, tickets.id
             FROM tickets JOIN trackers ON trackers.id = tracker_id WHERE tickets.id = ?1",
        )?
        .query_row([id], ticket_at)
        .optional()?;
    if ticket.is_some() {
        return Ok(ticket);
    }
    let tracker = transaction
        .prepare_cached("SELECT workspace_id, project_id, id FROM trackers WHERE id = ?1")?
        .query_row([id], |row| Ok(Whereabouts::Tracker(tracker_at(row)?)))
        .optional()?;
    if tracker.is_some() {
        return Ok(tracker);
    }
    Ok(transaction
        .prepare_cached("SELECT workspace_id, id FROM projects WHERE id = ?1")?
        .query_row([id], |row| {
            Ok(Whereabouts::Project {
                workspace: row.get(0)?,
                id: row.get(1)?,
            })
        })
        .optional()?)
}

/// What the record that is there is called, and what it is.
fn named(
    transaction: &Transaction<'_>,
    at: Whereabouts,
) -> Result<(String, FoundKind), RecordError> {
    let named = match at {
        Whereabouts::Project { id, .. } => transaction
            .prepare_cached("SELECT name FROM projects WHERE id = ?1")?
            .query_row([id], |row| Ok((row.get(0)?, FoundKind::Project))),
        Whereabouts::Item { id, .. } => transaction
            .prepare_cached("SELECT title, kind FROM items WHERE id = ?1")?
            .query_row([id], |row| {
                let Word(kind) = row.get(1)?;
                Ok((row.get(0)?, FoundKind::Item(kind)))
            }),
        Whereabouts::Tracker(TrackerAt { id, .. }) => transaction
            .prepare_cached("SELECT name, key FROM trackers WHERE id = ?1")?
            .query_row([id], |row| {
                Ok((row.get(0)?, FoundKind::Tracker(row.get(1)?)))
            }),
        Whereabouts::Ticket { id, .. } => transaction
            .prepare_cached(
                "SELECT title, kind, key, ticket_number
                 FROM tickets JOIN trackers ON trackers.id = tracker_id WHERE tickets.id = ?1",
            )?
            .query_row([id], |row| {
                let (Word(kind), key): (_, TrackerKey) = (row.get(1)?, row.get(2)?);
                let name = key.ticket_name(row.get(3)?);
                Ok((row.get(0)?, FoundKind::Ticket(kind, name)))
            }),
    };
    Ok(named?)
}

fn look_in_projects(
    transaction: &Transaction<'_>,
    workspace: Option<Id>,
    search: &mut Search<'_>,
) -> Result<(), RecordError> {
    let mut projects = transaction.prepare_cached(
        "SELECT workspace_id, id, name, description FROM projects
         WHERE (?1 IS NULL OR workspace_id = ?1)
         AND (NOT ?2 OR id IN (SELECT id FROM open_to_ai)) ORDER BY updated_at DESC",
    )?;
    let mut rows = projects.query(params![workspace, search.is_for_ai])?;
    while let Some(row) = rows.next()?.filter(|_| !search.is_full()) {
        let at = Whereabouts::Project {
            workspace: row.get(0)?,
            id: row.get(1)?,
        };
        if let Some(unnamed) = search.look(at, FoundKind::Project, row.get(2)?) {
            let description: String = row.get(3)?;
            search.look_in(unnamed, &[&description]);
        }
    }
    Ok(())
}

fn look_in_items(
    transaction: &Transaction<'_>,
    workspace: Option<Id>,
    project: Option<Id>,
    search: &mut Search<'_>,
) -> Result<(), RecordError> {
    // Without what they say, which would all be read to put them in order.
    let mut items = transaction.prepare_cached(&format!(
        "SELECT workspace_id, project_id, id, kind, title FROM items
         WHERE (?1 IS NULL OR workspace_id = ?1) AND (?2 IS NULL OR project_id = ?2)
         AND (NOT ?3 OR {OPEN}) ORDER BY updated_at DESC"
    ))?;
    let mut said_by = transaction.prepare_cached("SELECT content FROM items WHERE id = ?1")?;
    let mut rows = items.query(params![workspace, project, search.is_for_ai])?;
    while let Some(row) = rows.next()?.filter(|_| !search.is_full()) {
        let Word(kind) = row.get(3)?;
        let id: Id = row.get(2)?;
        // What an item says is read only where its name does not have the words.
        let Some(unnamed) = search.look(item_at(row)?, FoundKind::Item(kind), row.get(4)?) else {
            continue;
        };
        let Json(content): Json<Value> = said_by.query_row([id], |row| row.get(0))?;
        let mut said = Vec::new();
        // The words of a page stand between its elements.
        let page = content["html"].as_str().map(html_pages::words);
        match &page {
            Some(words) => said.push(words.as_str()),
            None => texts_of(&content, &mut said),
        }
        search.look_in(unnamed, &said);
    }
    Ok(())
}

/// The trackers and then their tickets.
fn look_in_trackers(
    transaction: &Transaction<'_>,
    workspace: Option<Id>,
    project: Option<Id>,
    search: &mut Search<'_>,
) -> Result<(), RecordError> {
    let mut trackers = transaction.prepare_cached(&format!(
        "SELECT workspace_id, project_id, id, key, name FROM trackers
         WHERE (?1 IS NULL OR workspace_id = ?1) AND (?2 IS NULL OR project_id = ?2)
         AND (NOT ?3 OR {OPEN}) ORDER BY updated_at DESC"
    ))?;
    let mut rows = trackers.query(params![workspace, project, search.is_for_ai])?;
    while let Some(row) = rows.next()?.filter(|_| !search.is_full()) {
        let at = Whereabouts::Tracker(tracker_at(row)?);
        // It says nothing but its name.
        search.look(at, FoundKind::Tracker(row.get(3)?), row.get(4)?);
    }
    let mut tickets = transaction.prepare_cached(&format!(
        "SELECT workspace_id, project_id, trackers.id, tickets.id, kind, title,
           format('%s-%d', key, ticket_number)
         FROM tickets JOIN trackers ON trackers.id = tracker_id
         WHERE (?1 IS NULL OR workspace_id = ?1) AND (?2 IS NULL OR project_id = ?2)
         AND (NOT ?3 OR {OPEN}) ORDER BY tickets.updated_at DESC"
    ))?;
    let mut said_by =
        transaction.prepare_cached("SELECT description FROM tickets WHERE id = ?1")?;
    let mut rows = tickets.query(params![workspace, project, search.is_for_ai])?;
    while let Some(row) = rows.next()?.filter(|_| !search.is_full()) {
        let Word(kind) = row.get(4)?;
        let kind = FoundKind::Ticket(kind, row.get(6)?);
        let id: Id = row.get(3)?;
        if let Some(unnamed) = search.look(ticket_at(row)?, kind, row.get(5)?) {
            let description: String = said_by.query_row([id], |row| row.get(0))?;
            search.look_in(unnamed, &[&description]);
        }
    }
    Ok(())
}

fn item_at(row: &Row<'_>) -> rusqlite::Result<Whereabouts> {
    Ok(Whereabouts::Item {
        workspace: row.get(0)?,
        project: row.get(1)?,
        id: row.get(2)?,
    })
}

fn tracker_at(row: &Row<'_>) -> rusqlite::Result<TrackerAt> {
    Ok(TrackerAt {
        workspace_id: row.get(0)?,
        project_id: row.get(1)?,
        id: row.get(2)?,
    })
}

fn ticket_at(row: &Row<'_>) -> rusqlite::Result<Whereabouts> {
    Ok(Whereabouts::Ticket {
        at: tracker_at(row)?,
        id: row.get(3)?,
    })
}
