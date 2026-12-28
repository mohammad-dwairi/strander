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
pub(crate) struct TickCriterion {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// The id of the criterion, which read_ticket gives.
    pub(in crate::actions) criterion: String,
    /// Whether it is met.
    pub(in crate::actions) is_done: bool,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeCriterion {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// The id of the criterion, which read_ticket gives.
    pub(in crate::actions) criterion: String,
    /// What it says now, as you read it.
    pub(in crate::actions) was: String,
    /// What it says from now on, in one line.
    pub(in crate::actions) text: String,
}

pub(in crate::actions) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    takes: ChangeCriterion,
) -> Result<Done, Refusal> {
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
    let criterion = places::id("criterion", &takes.criterion)?;
    let said = line("text", &takes.text)?;
    let ticket = records.read_ticket(at, id).await?;
    let known = (ticket.criteria.iter().find(|one| one.id == criterion))
        .ok_or_else(|| Refusal::new("The ticket has no such criterion. read_ticket has them."))?;
    // A criterion has no revision, so its words say what the change was made on.
    if known.text.as_str() != takes.was.trim() {
        return Err(Refusal::new(
            "The criterion does not say `was` any more. Read the ticket again, and make your change on what it says now.",
        ));
    }
    let change = records.change_criterion(at, id, criterion, said, known.is_done);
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

pub(in crate::actions) async fn tick(
    records: &Records,
    open: Option<&OpenNow>,
    takes: TickCriterion,
) -> Result<Done, Refusal> {
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
    let criterion = places::id("criterion", &takes.criterion)?;
    let ticket = records.read_ticket(at, id).await?;
    let text = (ticket.criteria.iter().find(|one| one.id == criterion))
        .map(|one| one.text.clone())
        .ok_or_else(|| Refusal::new("The ticket has no such criterion. read_ticket has them."))?;
    let change = records.change_criterion(at, id, criterion, text, takes.is_done);
    done(records, at, &change.await?).await
}
