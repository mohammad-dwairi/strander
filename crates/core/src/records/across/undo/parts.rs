use serde_json::{Map, Value};

use crate::records::RecordError;
use crate::records::content::item::ItemDetails;
use crate::records::database::changes::read;

/// What an item says, part by part: its title and the sections of its kind. Each part can change and go back by itself.
pub(in crate::records::across) fn parts_of_item(kept: &Value) -> Map<String, Value> {
    let mut parts = Map::new();
    let details = &kept["details"];
    parts.insert("title".into(), details["title"].clone());
    if let Some(sections) = details["content"].as_object() {
        parts.extend((sections.clone().into_iter()).filter(|(name, _)| name != "kind"));
    }
    parts
}

/// The same for a ticket: all that a person can say of one, but its place.
pub(in crate::records::across) fn parts_of_ticket(kept: &Value) -> Map<String, Value> {
    const PARTS: [&str; 10] = [
        "title",
        "description",
        "kind",
        "parentId",
        "columnId",
        "sprintId",
        "priority",
        "labels",
        "points",
        "due",
    ];
    (PARTS.into_iter())
        .map(|name| (name.to_owned(), kept[name].clone()))
        .collect()
}

/// The names of the parts that say something else after a change.
pub(in crate::records::across) fn changed_parts(
    before: &Map<String, Value>,
    after: &Map<String, Value>,
) -> Vec<String> {
    (after.iter())
        .filter(|(name, value)| before.get(*name).unwrap_or(&Value::Null) != *value)
        .map(|(name, _)| name.clone())
        .collect()
}

pub(in crate::records::across) fn item_details(kept: &Value) -> Result<ItemDetails, RecordError> {
    read(kept["details"].clone())
}

/// Puts each part of `now` that the change gave another value back, when it still has that value.
pub(super) fn go_back(now: &mut Value, before: &Value, after: &Value) -> Result<(), RecordError> {
    let parts: Vec<_> = (after.as_object().into_iter())
        .flat_map(|parts| parts.keys().cloned())
        .collect();
    for part in parts {
        go_back_in(now, before, after, &part)?;
    }
    Ok(())
}

pub(super) fn go_back_in(
    now: &mut Value,
    before: &Value,
    after: &Value,
    part: &str,
) -> Result<(), RecordError> {
    if before[part] != after[part] {
        if now[part] != after[part] {
            return Err(RecordError::ChangedSince);
        }
        now[part] = before[part].clone();
    }
    Ok(())
}
