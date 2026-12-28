use serde_json::json;

use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_creation;
use crate::records::across::undo::parts::{changed_parts, parts_of_ticket};
use crate::records::database::changes::{Action, Record, read};
use crate::records::tracker::ticket;
use crate::records::tracker::ticket::{TicketProperty, TicketSpot, said_of};

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let id = undoing.id()?;
    let tracker = undoing.tracker(Some(ticket::tracker_of(transaction, id)?))?;
    let ticket = ticket::find(transaction, tracker.id, id)?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(_)) => {
            check_creation(transaction, change)?;
            ticket::delete(transaction, operation, id)?;
            operation.took_back(Record::Ticket, id, &ticket.summary.kind)
        }
        (Action::Change, Some(before), Some(after)) => {
            let now = parts_of_ticket(&said_of(&ticket)?);
            let (before, after) = (parts_of_ticket(before), parts_of_ticket(after));
            let parts = changed_parts(&before, &after);
            if parts.iter().any(|part| now[part] != after[part]) {
                return Err(RecordError::ChangedSince);
            }
            let mut back = ticket.clone();
            back.summary.updated_at = operation.at;
            for part in parts {
                let value = before[&part].clone();
                let property = match part.as_str() {
                    "title" => {
                        back.summary.title = read(value)?;
                        continue;
                    }
                    "description" => {
                        back.description = read(value)?;
                        continue;
                    }
                    "parentId" => "epic",
                    "columnId" => "column",
                    "sprintId" => "sprint",
                    name => name,
                };
                // What it goes back to can be gone by now, so it is a choice like any other.
                let property: TicketProperty = read(json!({"name": property, "value": value}))?;
                ticket::set(transaction, &tracker, &mut back.summary, &property)?;
            }
            if (&back.summary.title, &back.description)
                != (&ticket.summary.title, &ticket.description)
            {
                back.summary.revision += 1;
            }
            ticket::save(transaction, operation, &ticket, &back)
        }
        (Action::Move, Some(before), Some(after)) => {
            let (before, after): (TicketSpot, TicketSpot) =
                (read(before.clone())?, read(after.clone())?);
            let stands = TicketSpot {
                before_id: ticket::next_of(transaction, tracker.id, &ticket.summary)?,
            };
            if stands != after {
                return Err(RecordError::ChangedSince);
            }
            ticket::put(transaction, tracker.id, id, before)?;
            operation.moved(Record::Ticket, id, after, before)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
