use serde::Serialize;
use strander_core::foundation::values::Id;
use strander_core::records::{ActivityOfPlace, Item, Records, TicketSummary, Tracker, TrackerAt};
use ts_rs::TS;

use super::Record;
use crate::actions::places;
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

/// Where something was done, for the person to follow.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WorkPlace {
    #[ts(type = "string")]
    pub workspace_id: Id,
    /// Nothing for the workspace itself.
    #[ts(type = "string | null")]
    pub project_id: Option<Id>,
    pub place: ActivityOfPlace,
}

/// Where the record of `reference` is, an id or the name of a ticket, for the person to follow.
pub(crate) async fn find_place(
    records: &Records,
    open: Option<&OpenNow>,
    reference: &str,
) -> Result<WorkPlace, Refusal> {
    match places::record(records, open, reference).await? {
        Record::Item(at) => {
            let item = (records.read_item(at.workspace, at.project, at.id)).await?;
            Ok(of_item(at.workspace, &item))
        }
        Record::Ticket(at, id) => {
            let ticket = records.read_ticket(at, id).await?;
            let board = records.read_board(at).await?;
            Ok(of_ticket(at, &board.tracker, &ticket.summary))
        }
    }
}

pub(in crate::actions) fn of_ticket(
    at: TrackerAt,
    tracker: &Tracker,
    ticket: &TicketSummary,
) -> WorkPlace {
    WorkPlace {
        workspace_id: at.workspace_id,
        project_id: Some(at.project_id),
        place: ActivityOfPlace::Ticket {
            id: ticket.id,
            tracker_id: at.id,
            kind: ticket.kind,
            title: ticket.title.as_str().to_owned(),
            name: name_of(tracker, ticket),
        },
    }
}

pub(in crate::actions) fn name_of(tracker: &Tracker, ticket: &TicketSummary) -> String {
    format!("{}-{}", tracker.key.as_str(), ticket.ticket_number)
}

pub(in crate::actions) fn of_item(workspace: Id, item: &Item) -> WorkPlace {
    WorkPlace {
        workspace_id: workspace,
        project_id: item.project_id,
        place: ActivityOfPlace::Item {
            id: item.id,
            kind: item.details.content.kind(),
            title: item.details.title.as_str().to_owned(),
        },
    }
}
