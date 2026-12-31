use rusqlite::{OptionalExtension, Row, Transaction, params};
use serde_json::Value;
use time::OffsetDateTime;

use super::actor::Actor;
use super::record::{Action, Record};
use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::database::columns::{Json, Moment, Word};

pub(in crate::records) const SELECT: &str =
    "SELECT operation_id, workspace_id, number, actor, at, project_id, record, record_id, action, before, after
     FROM changes JOIN operations ON operations.id = operation_id";

/// One change, with the operation that made it.
pub(in crate::records) struct Kept {
    pub(in crate::records) operation: u32,
    pub(in crate::records) number: i64,
    pub(in crate::records) actor: Actor,
    pub(in crate::records) at: OffsetDateTime,
    pub(in crate::records) project: Option<Id>,
    pub(in crate::records) record: Record,
    pub(in crate::records) id: Option<Id>,
    pub(in crate::records) action: Action,
    pub(in crate::records) before: Option<Value>,
    pub(in crate::records) after: Option<Value>,
}

pub(in crate::records) fn kept_of(row: &Row<'_>) -> rusqlite::Result<Kept> {
    let Moment(at) = row.get("at")?;
    let json = |name: &str| -> rusqlite::Result<Option<Value>> {
        let json: Option<Json<Value>> = row.get(name)?;
        Ok(json.map(|Json(value)| value))
    };
    Ok(Kept {
        operation: row.get("operation_id")?,
        number: row.get("number")?,
        actor: row.get("actor")?,
        at,
        project: row.get("project_id")?,
        record: row.get("record").map(|Word(record)| record)?,
        id: row.get("record_id")?,
        action: row.get("action").map(|Word(action)| action)?,
        before: json("before")?,
        after: json("after")?,
    })
}

/// All that the operation `id` of the workspace changed, in order. There is at least one.
pub(in crate::records) fn changes_of(
    transaction: &Transaction<'_>,
    workspace: Id,
    id: u32,
) -> Result<Vec<Kept>, RecordError> {
    let changes: Vec<_> = transaction
        .prepare_cached(&format!(
            "{SELECT} WHERE operations.id = ?1 AND workspace_id = ?2 ORDER BY number"
        ))?
        .query_map(params![id, workspace], kept_of)?
        .collect::<Result<_, _>>()?;
    if changes.is_empty() {
        return Err(RecordError::ChangeNotFound);
    }
    Ok(changes)
}

/// The operation that took back the one with `id`, when nothing took that one back in turn.
pub(in crate::records) fn undone_by(
    transaction: &Transaction<'_>,
    id: u32,
) -> rusqlite::Result<Option<u32>> {
    transaction
        .prepare_cached(
            "SELECT id FROM operations WHERE undoes = ?1
             AND NOT EXISTS (SELECT 1 FROM operations later WHERE later.undoes = operations.id)
             ORDER BY id DESC LIMIT 1",
        )?
        .query_row([id], |row| row.get(0))
        .optional()
}

/// Reads what was kept of a record. The error never says what stands there.
pub(in crate::records) fn read<T: serde::de::DeserializeOwned>(
    kept: Value,
) -> Result<T, RecordError> {
    serde_json::from_value(kept)
        .map_err(|_| RecordError::Damaged("a change that was kept does not parse".into()))
}
