//! The links between items, and between an item and a ticket.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::json;
use strander_core::records::Records;

use crate::actions::done::Done;
use crate::actions::places::{self, Record, find_place};
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct LinkRecords {
    /// The id of a document, a canvas, a page or a tour, or the name of a ticket, such as PAY-12.
    pub(in crate::actions) one: String,
    /// The id of a document, a canvas, a page or a tour, or the name of a ticket, such as PAY-12.
    pub(in crate::actions) other: String,
    /// Whether they are linked from now on. Without it, they are. `false` takes the link away.
    #[serde(default)]
    pub(in crate::actions) is_linked: Option<bool>,
}

pub(in crate::actions) async fn link(
    records: &Records,
    open: Option<&OpenNow>,
    takes: LinkRecords,
) -> Result<Done, Refusal> {
    let is_linked = takes.is_linked.unwrap_or(true);
    let one = places::record(records, open, &takes.one).await?;
    let other = places::record(records, open, &takes.other).await?;
    match (one, other) {
        (Record::Item(one), Record::Item(other)) => {
            if (one.workspace, one.project) != (other.workspace, other.project) {
                return Err(Refusal::new(
                    "Only two things of one project can be linked.",
                ));
            }
            let at = (one.workspace, one.project);
            match is_linked {
                true => records.link_items(at.0, at.1, one.id, other.id).await?,
                false => records.unlink_items(at.0, at.1, one.id, other.id).await?,
            }
        }
        (Record::Item(item), Record::Ticket(at, ticket))
        | (Record::Ticket(at, ticket), Record::Item(item)) => {
            records.link_ticket(at, ticket, item.id, is_linked).await?;
        }
        (Record::Ticket(..), Record::Ticket(..)) => {
            return Err(Refusal::new(
                "Two tickets cannot be linked. Name the other one in the description or in a comment.",
            ));
        }
    }
    let about = find_place(records, open, &takes.one).await?;
    Ok(Done::at(json!({ "linked": is_linked }), about))
}
