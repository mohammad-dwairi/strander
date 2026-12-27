//! Finds records by their words and by their ids, wherever they are.

use rusqlite::{OptionalExtension, Row, params};
use serde_json::Value;

use super::Store;
use super::columns::{Json, Word};
use crate::records::{Found, FoundKind, RecordError, TrackerAt, TrackerKey, Whereabouts};
use crate::values::{Id, Line};

/// How many characters an excerpt has on each side of the word that was found.
const AROUND: usize = 80;

impl Store {
    pub(in crate::records) fn search(
        &self,
        text: &Line<200>,
        most: usize,
    ) -> Result<Vec<Found>, RecordError> {
        let words: Vec<String> = (text.as_str().split_whitespace())
            .map(str::to_lowercase)
            .collect();
        self.read(|transaction| {
            let (mut by_title, mut by_text) = (Vec::new(), Vec::new());
            let mut look = |at: Whereabouts, kind: FoundKind, title: String, said: &[&str]| {
                let named = match &kind {
                    FoundKind::Ticket(_, name) => format!("{name} {title}").to_lowercase(),
                    _ => title.to_lowercase(),
                };
                if words.iter().all(|word| named.contains(word)) {
                    by_title.push(Found {
                        at,
                        kind,
                        title,
                        excerpt: None,
                    });
                    return;
                }
                let lower: Vec<String> = said.iter().map(|text| text.to_lowercase()).collect();
                let has = |word: &String| {
                    named.contains(word) || lower.iter().any(|text| text.contains(word))
                };
                if by_text.len() < most && words.iter().all(has) {
                    let excerpt = said.iter().zip(&lower).find_map(|(text, lower)| {
                        let place = words.iter().find_map(|word| lower.find(word))?;
                        // In a few languages a small letter takes more bytes, and its place is not that in the text.
                        let is_same = text.len() == lower.len() && text.is_char_boundary(place);
                        Some(excerpt(if is_same { text } else { lower }, place))
                    });
                    by_text.push(Found {
                        at,
                        kind,
                        title,
                        excerpt,
                    });
                }
            };

            let mut projects = transaction.prepare_cached(
                "SELECT workspace_id, id, name, description FROM projects ORDER BY updated_at DESC",
            )?;
            let mut rows = projects.query([])?;
            while let Some(row) = rows.next()? {
                let at = Whereabouts::Project {
                    workspace: row.get(0)?,
                    id: row.get(1)?,
                };
                let description: String = row.get(3)?;
                look(at, FoundKind::Project, row.get(2)?, &[&description]);
            }

            let mut items = transaction.prepare_cached(
                "SELECT workspace_id, project_id, id, kind, title, content FROM items
                 ORDER BY updated_at DESC",
            )?;
            let mut rows = items.query([])?;
            while let Some(row) = rows.next()? {
                let (Word(kind), Json(content)) = (row.get(3)?, row.get(5)?);
                let content: Value = content;
                let mut said = Vec::new();
                texts_of(&content, &mut said);
                look(item_at(row)?, FoundKind::Item(kind), row.get(4)?, &said);
            }

            let mut tickets = transaction.prepare_cached(
                "SELECT workspace_id, project_id, trackers.id, tickets.id, kind, title, description,
                   format('%s-%d', key, ticket_number)
                 FROM tickets JOIN trackers ON trackers.id = tracker_id ORDER BY tickets.updated_at DESC",
            )?;
            let mut rows = tickets.query([])?;
            while let Some(row) = rows.next()? {
                let Word(kind) = row.get(4)?;
                let description: String = row.get(6)?;
                let kind = FoundKind::Ticket(kind, row.get(7)?);
                look(ticket_at(row)?, kind, row.get(5)?, &[&description]);
            }

            by_title.append(&mut by_text);
            by_title.truncate(most);
            Ok(by_title)
        })
    }

    pub(in crate::records) fn whereabouts(
        &self,
        id: Id,
    ) -> Result<Option<Whereabouts>, RecordError> {
        self.read(|transaction| {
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
        })
    }

    pub(in crate::records) fn tickets_named(
        &self,
        key: &TrackerKey,
        number: u32,
    ) -> Result<Vec<Whereabouts>, RecordError> {
        self.read(|transaction| {
            Ok(transaction
                .prepare_cached(
                    "SELECT workspace_id, project_id, trackers.id, tickets.id
                     FROM tickets JOIN trackers ON trackers.id = tracker_id
                     WHERE key = ?1 AND ticket_number = ?2 ORDER BY tickets.number",
                )?
                .query_map(params![key, number], ticket_at)?
                .collect::<Result<_, _>>()?)
        })
    }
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

/// Every text in what an item says. An id is one too, and nobody looks for one by its words.
fn texts_of<'v>(value: &'v Value, texts: &mut Vec<&'v str>) {
    match value {
        Value::String(text) => texts.push(text),
        Value::Array(all) => all.iter().for_each(|one| texts_of(one, texts)),
        Value::Object(all) => (all.iter())
            .filter(|(name, _)| *name != "kind" && *name != "id")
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
