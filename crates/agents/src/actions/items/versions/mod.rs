//! What an app is told of the versions of a document, which its changes make by themselves.

use serde_json::{Value, json};
use strander_core::foundation::values::Line;
use strander_core::records::{DocumentAt, Records};

use crate::actions::places::ItemAt;
use crate::actions::refusal::Refusal;

/// The last version of a document, or nothing when it has none. Who wrote it is null for the person.
pub(super) async fn last(records: &Records, at: ItemAt) -> Result<Option<Value>, Refusal> {
    let versions = records.list_versions(document(at)).await?;
    let last = versions.versions.first().map(|last| {
        json!({
            "number": last.number,
            "by": last.app,
            "note": last.name,
            "is_typed_since": versions.is_typed_since,
        })
    });
    Ok(last)
}

/// Says of the version that an app just made what it changed in it. The text is saved by then, so when somebody already
/// wrote on, it goes without.
pub(super) async fn note(records: &Records, at: ItemAt, revision: u32, note: Line<120>) {
    let _ = records
        .save_version(document(at), revision, Some(note))
        .await;
}

/// The number of the last version of a document.
pub(super) async fn last_number(records: &Records, at: ItemAt) -> Option<u32> {
    let versions = records.list_versions(document(at)).await.ok()?;
    versions.versions.first().map(|last| last.number)
}

pub(super) fn document(at: ItemAt) -> DocumentAt {
    DocumentAt {
        workspace: at.workspace,
        project: at.project,
        id: at.id,
    }
}
