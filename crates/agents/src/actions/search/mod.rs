//! The search in what was written.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Line;
use strander_core::records::{Found, FoundKind, Records, Whereabouts};

use super::done::Done;
use super::refusal::Refusal;

const MOST_FOUND: usize = 30;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct Search {
    /// The words to look for, as they are written there.
    pub(super) words: String,
}

pub(super) async fn search(records: &Records, takes: Search) -> Result<Done, Refusal> {
    let words = Refusal::of("words", Line::parse(&takes.words))?;
    let found = records.search(words, MOST_FOUND).await?;
    let found: Vec<_> = found.iter().map(describe_found).collect();
    Ok(Done::read(json!({ "found": found })))
}

fn describe_found(found: &Found) -> Value {
    let (id, project) = match found.at {
        Whereabouts::Project { id, .. } => (id, None),
        Whereabouts::Item { id, project, .. } => (id, project),
        Whereabouts::Tracker(at) => (at.id, Some(at.project_id)),
        Whereabouts::Ticket { at, id } => (id, Some(at.project_id)),
    };
    let mut says = match &found.kind {
        FoundKind::Project => json!({ "kind": "project" }),
        FoundKind::Item(kind) => json!({ "kind": kind }),
        FoundKind::Tracker(key) => json!({ "kind": "tracker", "key": key }),
        FoundKind::Ticket(kind, name) => json!({ "kind": kind, "ticket": name }),
    };
    says["id"] = json!(id);
    says["title"] = found.title.as_str().into();
    if let Some(project) = project {
        says["project"] = json!(project);
    } else if let Whereabouts::Item { workspace, .. } = found.at {
        says["workspace"] = json!(workspace);
    }
    if let Some(excerpt) = &found.excerpt {
        says["excerpt"] = excerpt.as_str().into();
    }
    says
}
