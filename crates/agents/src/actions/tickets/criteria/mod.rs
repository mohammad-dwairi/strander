//! What has to be true before a ticket is done.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::Records;

use super::done;
use crate::actions::done::Done;
use crate::actions::given::line;
use crate::actions::places;
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct AddCriterion {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// What has to be true, in one line.
    pub(in crate::actions) text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeCriterion {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// The id of the criterion, which read_ticket gives.
    pub(in crate::actions) criterion: String,
    /// Whether it is met.
    #[serde(default)]
    pub(in crate::actions) is_done: Option<bool>,
    /// What it says from now on, in one line.
    #[serde(default)]
    pub(in crate::actions) text: Option<String>,
    /// What it says now, as you read it. A new `text` needs it.
    #[serde(default)]
    pub(in crate::actions) was: Option<String>,
}

pub(in crate::actions) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    takes: ChangeCriterion,
) -> Result<Done, Refusal> {
    if takes.text.is_none() && takes.is_done.is_none() {
        return Err(Refusal::new("Give `is_done`, or a new `text`, or both."));
    }
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
    let criterion = places::id("criterion", &takes.criterion)?;
    let ticket = records.read_ticket(at, id).await?;
    let known = (ticket.criteria.iter().find(|one| one.id == criterion))
        .ok_or_else(|| Refusal::new("The ticket has no such criterion. read_ticket has them."))?;
    let said = match &takes.text {
        Some(text) => {
            let was = (takes.was.as_deref())
                .ok_or_else(|| Refusal::new("A new `text` needs `was`: what it says now."))?;
            // A criterion has no revision, so its words say what the change was made on.
            if known.text.as_str() != was.trim() {
                return Err(Refusal::new(
                    "The criterion does not say `was` any more. Read the ticket again, and make your change on what it says now.",
                ));
            }
            line("text", text)?
        }
        None => known.text.clone(),
    };
    let is_done = takes.is_done.unwrap_or(known.is_done);
    let change = records.change_criterion(at, id, criterion, said, is_done);
    done(records, at, &change.await?).await
}

pub(in crate::actions) async fn add(
    records: &Records,
    open: Option<&OpenNow>,
    takes: AddCriterion,
) -> Result<Done, Refusal> {
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
    let criterion = line("text", &takes.text)?;
    let ticket = records.add_criterion(at, id, Id::new(), criterion).await?;
    done(records, at, &ticket).await
}
