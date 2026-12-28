//! Finds records by their words and by their ids, wherever they are.

use rusqlite::{OptionalExtension, Row, Transaction, params};
use serde_json::Value;

use super::Store;
use super::columns::{Json, Word};
use super::projects::{check_workspace, find_project};
use crate::pages;
use crate::records::{
    Found, FoundGroup, FoundKind, FoundRecord, FoundRecords, RecordError, TrackerAt, TrackerKey,
    Whereabouts,
};
use crate::values::{Id, Line};

/// How many characters an excerpt has on each side of the word that was found.
const AROUND: usize = 80;

/// What an item says that nobody wrote as words: what a part of it is, and where and how it is drawn.
const NO_WORDS: [&str; 18] = [
    "kind",
    "id",
    "screens",
    "look",
    "background",
    "type",
    "colour",
    "paper",
    "itemId",
    "shape",
    "style",
    "fromNode",
    "fromSide",
    "fromEnd",
    "toNode",
    "toSide",
    "toEnd",
    "bends",
];

/// Collects what has all the words, first by what it is called and then by what is written in it.
struct Search<'w> {
    words: &'w [String],
    /// How many are kept of each of the two.
    most: usize,
    /// The workspace in which nothing is found, if any.
    hidden: Option<Id>,
    by_title: Vec<Found>,
    by_text: Vec<Found>,
}

impl<'w> Search<'w> {
    fn new(words: &'w [String], most: usize, hidden: Option<Id>) -> Self {
        Self {
            words,
            most,
            hidden,
            by_title: Vec::new(),
            by_text: Vec::new(),
        }
    }

    fn look(&mut self, at: Whereabouts, kind: FoundKind, title: String, said: &[&str]) {
        if self.by_title.len() == self.most || self.hidden == Some(at.workspace()) {
            return;
        }
        let named = match &kind {
            FoundKind::Ticket(_, name) => format!("{name} {title}").to_lowercase(),
            FoundKind::Tracker(key) => format!("{} {title}", key.as_str()).to_lowercase(),
            _ => title.to_lowercase(),
        };
        if self.words.iter().all(|word| named.contains(word)) {
            self.by_title.push(Found {
                at,
                kind,
                title,
                excerpt: None,
            });
            return;
        }
        if self.by_text.len() == self.most {
            return;
        }
        let lower: Vec<String> = said.iter().map(|text| text.to_lowercase()).collect();
        let has =
            |word: &String| named.contains(word) || lower.iter().any(|text| text.contains(word));
        if self.words.iter().all(has) {
            let excerpt = said.iter().zip(&lower).find_map(|(text, lower)| {
                let place = self.words.iter().find_map(|word| lower.find(word))?;
                // In a few languages a small letter takes more bytes, and its place is not that in the text.
                let is_same = text.len() == lower.len() && text.is_char_boundary(place);
                Some(excerpt(if is_same { text } else { lower }, place))
            });
            self.by_text.push(Found {
                at,
                kind,
                title,
                excerpt,
            });
        }
    }

    fn end(mut self) -> Vec<Found> {
        self.by_title.append(&mut self.by_text);
        self.by_title.truncate(self.most);
        self.by_title
    }
}

fn words_of(text: &Line<200>) -> Vec<String> {
    (text.as_str().split_whitespace())
        .map(str::to_lowercase)
        .collect()
}

impl Store {
    pub(in crate::records) fn search(
        &self,
        text: &Line<200>,
        most: usize,
    ) -> Result<Vec<Found>, RecordError> {
        let words = words_of(text);
        self.read(|transaction| {
            let mut search = Search::new(&words, most, self.hidden(transaction)?);
            look_in_projects(transaction, None, &mut search)?;
            look_in_items(transaction, None, None, &mut search)?;
            look_in_trackers(transaction, None, None, &mut search)?;
            Ok(search.end())
        })
    }

    pub(in crate::records) fn search_in(
        &self,
        workspace: Id,
        project: Option<Id>,
        text: &Line<200>,
        most: usize,
    ) -> Result<FoundRecords, RecordError> {
        let words = words_of(text);
        self.read(|transaction| {
            check_workspace(transaction, workspace)?;
            if let Some(id) = project {
                find_project(transaction, id)?
                    .filter(|project| project.workspace_id == workspace)
                    .ok_or(RecordError::ProjectNotFound)?;
            }
            // One more than is given says whether there are more.
            let group = |look: &dyn Fn(&mut Search<'_>) -> Result<(), RecordError>| {
                let mut search = Search::new(&words, most + 1, None);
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

    pub(in crate::records) fn whereabouts(
        &self,
        id: Id,
    ) -> Result<Option<Whereabouts>, RecordError> {
        self.read(|transaction| {
            let hidden = self.hidden(transaction)?;
            Ok(whereabouts(transaction, id)?.filter(|at| Some(at.workspace()) != hidden))
        })
    }

    pub(in crate::records) fn look_up(
        &self,
        workspace: Id,
        id: Id,
    ) -> Result<Option<FoundRecord>, RecordError> {
        self.read(|transaction| {
            check_workspace(transaction, workspace)?;
            let Some(at) = whereabouts(transaction, id)?.filter(|at| at.workspace() == workspace)
            else {
                return Ok(None);
            };
            let (title, kind) = named(transaction, at)?;
            Ok(Some(FoundRecord::from(Found {
                at,
                kind,
                title,
                excerpt: None,
            })))
        })
    }

    pub(in crate::records) fn tickets_named(
        &self,
        key: &TrackerKey,
        number: u32,
    ) -> Result<Vec<Whereabouts>, RecordError> {
        self.read(|transaction| {
            let hidden = self.hidden(transaction)?;
            let mut tickets: Vec<_> = transaction
                .prepare_cached(
                    "SELECT workspace_id, project_id, trackers.id, tickets.id
                     FROM tickets JOIN trackers ON trackers.id = tracker_id
                     WHERE key = ?1 AND ticket_number = ?2 ORDER BY tickets.number",
                )?
                .query_map(params![key, number], ticket_at)?
                .collect::<Result<_, _>>()?;
            tickets.retain(|at: &Whereabouts| Some(at.workspace()) != hidden);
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
                let number: u32 = row.get(3)?;
                let name = format!("{}-{number}", key.as_str());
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
         WHERE ?1 IS NULL OR workspace_id = ?1 ORDER BY updated_at DESC",
    )?;
    let mut rows = projects.query([workspace])?;
    while let Some(row) = rows.next()? {
        let at = Whereabouts::Project {
            workspace: row.get(0)?,
            id: row.get(1)?,
        };
        let description: String = row.get(3)?;
        search.look(at, FoundKind::Project, row.get(2)?, &[&description]);
    }
    Ok(())
}

fn look_in_items(
    transaction: &Transaction<'_>,
    workspace: Option<Id>,
    project: Option<Id>,
    search: &mut Search<'_>,
) -> Result<(), RecordError> {
    let mut items = transaction.prepare_cached(
        "SELECT workspace_id, project_id, id, kind, title, content FROM items
         WHERE (?1 IS NULL OR workspace_id = ?1) AND (?2 IS NULL OR project_id = ?2)
         ORDER BY updated_at DESC",
    )?;
    let mut rows = items.query([workspace, project])?;
    while let Some(row) = rows.next()? {
        let (Word(kind), Json(content)) = (row.get(3)?, row.get(5)?);
        let content: Value = content;
        let mut said = Vec::new();
        // The words of a page stand between its elements.
        let page = content["html"].as_str().map(pages::words);
        match &page {
            Some(words) => said.push(words.as_str()),
            None => texts_of(&content, &mut said),
        }
        search.look(item_at(row)?, FoundKind::Item(kind), row.get(4)?, &said);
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
    let mut trackers = transaction.prepare_cached(
        "SELECT workspace_id, project_id, id, key, name FROM trackers
         WHERE (?1 IS NULL OR workspace_id = ?1) AND (?2 IS NULL OR project_id = ?2)
         ORDER BY updated_at DESC",
    )?;
    let mut rows = trackers.query([workspace, project])?;
    while let Some(row) = rows.next()? {
        let at = Whereabouts::Tracker(tracker_at(row)?);
        search.look(at, FoundKind::Tracker(row.get(3)?), row.get(4)?, &[]);
    }
    let mut tickets = transaction.prepare_cached(
        "SELECT workspace_id, project_id, trackers.id, tickets.id, kind, title, description,
           format('%s-%d', key, ticket_number)
         FROM tickets JOIN trackers ON trackers.id = tracker_id
         WHERE (?1 IS NULL OR workspace_id = ?1) AND (?2 IS NULL OR project_id = ?2)
         ORDER BY tickets.updated_at DESC",
    )?;
    let mut rows = tickets.query([workspace, project])?;
    while let Some(row) = rows.next()? {
        let Word(kind) = row.get(4)?;
        let description: String = row.get(6)?;
        let kind = FoundKind::Ticket(kind, row.get(7)?);
        search.look(ticket_at(row)?, kind, row.get(5)?, &[&description]);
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

/// Every text in what an item says that a person or an app wrote.
fn texts_of<'v>(value: &'v Value, texts: &mut Vec<&'v str>) {
    match value {
        Value::String(text) => texts.push(text),
        Value::Array(all) => all.iter().for_each(|one| texts_of(one, texts)),
        Value::Object(all) => (all.iter())
            .filter(|(name, _)| !NO_WORDS.contains(&name.as_str()))
            .for_each(|(_, one)| texts_of(one, texts)),
        _ => {}
    }
}

/// The words around `place` on one line.
fn excerpt(text: &str, place: usize) -> String {
    let start = (text[..place].char_indices().rev())
        .take(AROUND)
        .last()
        .map_or(place, |(start, _)| start);
    let around: String = text[start..].chars().take(2 * AROUND).collect();
    around.split_whitespace().collect::<Vec<_>>().join(" ")
}
