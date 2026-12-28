//! An item of any kind, with all that is written in it.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::records::{Content, Item, Records, Screens};

use super::canvases;
use crate::actions::done::{Done, moment};
use crate::actions::places;
use crate::actions::refusal::Refusal;

/// The most items that are read at once, and how long they get before the answer stops, in bytes. With the ids of the others it
/// stays below the 50,000 characters of which Claude Code makes a file. One item that is longer comes whole, alone.
const MOST_READ: usize = 100;

const LONGEST_READ: usize = 44_000;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadItem {
    /// The id of a plan, a document, a canvas or a scratch.
    pub(in crate::actions) id: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ReadItems {
    /// The ids of plans, documents, canvases and scratches, 100 at most.
    pub(in crate::actions) ids: Vec<String>,
}

pub(in crate::actions) async fn item(records: &Records, takes: ReadItem) -> Result<Done, Refusal> {
    whole(records, &takes.id).await.map(Done::read)
}

/// Reads as many of them as one answer has room for.
pub(in crate::actions) async fn items(
    records: &Records,
    takes: ReadItems,
) -> Result<Done, Refusal> {
    let ids = takes.ids;
    if ids.is_empty() || ids.len() > MOST_READ {
        return Err(Refusal(format!("Give 1 to {MOST_READ} `ids`.")));
    }
    let mut read = Vec::new();
    let mut length = 0;
    for id in &ids {
        // One that somebody just deleted does not keep the others.
        let says = match whole(records, id).await {
            Ok(says) => says,
            Err(why) => json!({ "id": id, "not_there": why.0 }),
        };
        length += says.to_string().len();
        if !read.is_empty() && length > LONGEST_READ {
            break;
        }
        read.push(says);
    }
    let left = &ids[read.len()..];
    let mut says = json!({ "items": read });
    if !left.is_empty() {
        says["not_read"] = json!(left);
    }
    Ok(Done::read(says))
}

/// An item with what it is linked to.
async fn whole(records: &Records, id: &str) -> Result<Value, Refusal> {
    let at = places::item(records, id).await?;
    let item = records.read_item(at.workspace, at.project, at.id).await?;
    let mut says = describe(&item);
    says["workspace"] = json!(at.workspace);

    let items = records.list_items(at.workspace, at.project).await?;
    let linked = (items.iter())
        .filter(|other| other.linked.contains(&at.id))
        .map(|other| json!({ "id": other.id, "kind": other.kind, "title": other.title }));
    let mut linked: Vec<_> = linked.collect();
    if let Some(project) = at.project {
        let tickets = (records.list_linked_tickets(at.workspace, project, at.id)).await?;
        linked.extend(tickets.iter().map(|linked| {
            let name = format!(
                "{}-{}",
                linked.tracker_key.as_str(),
                linked.ticket.ticket_number
            );
            json!({ "ticket": name, "title": linked.ticket.title, "column": linked.column.name })
        }));
    }
    says["linked"] = linked.into();
    Ok(says)
}

/// All that is written in an item, and the revision to change it on.
fn describe(item: &Item) -> Value {
    let content = &item.details.content;
    let mut says = json!({
        "id": item.id,
        "kind": content.kind(),
        "title": item.details.title,
        "revision": item.revision,
        "project": item.project_id,
        "changed": moment(item.updated_at),
    });
    match content {
        Content::Plan(plan) => {
            says["goal"] = json!(plan.goal);
            says["approach"] = json!(plan.approach);
            let decisions = plan.decisions.as_slice().iter().map(|decision| {
                json!({ "title": decision.title, "why": decision.why, "instead_of": decision.instead_of })
            });
            says["decisions"] = decisions.collect();
            says["steps"] = json!(plan.steps);
            says["open_questions"] = json!(plan.open_questions);
        }
        Content::Document(document) => {
            says["text"] = json!(document.text);
            says["screens"] = json!(match document.screens {
                Screens::Headings => "large_headings",
                Screens::AllHeadings => "all_headings",
                Screens::Breaks => "breaks_only",
            });
        }
        Content::Page(page) => says["html"] = json!(page.html),
        Content::Scratch(scratch) => says["text"] = json!(scratch.text),
        Content::Canvas(canvas) => canvases::describe(canvas, &mut says),
    }
    says
}
