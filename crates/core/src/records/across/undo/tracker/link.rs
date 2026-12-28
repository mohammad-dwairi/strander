use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_done;
use crate::records::code::codebase;
use crate::records::content::item;
use crate::records::database::changes::{Action, read};
use crate::records::tracker::ticket;
use crate::records::tracker::ticket::{LinkedPullRequest, link};

/// Takes back that a ticket was linked to an item, or that this link was taken away.
pub(in crate::records::across::undo) fn undo_item(
    undoing: &Undoing<'_>,
) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(pair)) => {
            let [ticket, item]: [Id; 2] = read(pair.clone())?;
            check_done(link::remove(transaction, ticket, item)?)?;
            operation.referred(ticket, item, false)?;
            undoing.touch(ticket)
        }
        (Action::Delete, Some(pair), _) => {
            let [ticket, item]: [Id; 2] = read(pair.clone())?;
            ticket::tracker_of(transaction, ticket)?;
            item::kind_of(transaction, undoing.at, item)?;
            check_done(link::insert(transaction, ticket, item)?)?;
            operation.referred(ticket, item, true)?;
            undoing.touch(ticket)
        }
        _ => Err(RecordError::ChangeStays),
    }
}

/// The same for a pull request.
pub(in crate::records::across::undo) fn undo_pull_request(
    undoing: &Undoing<'_>,
) -> Result<(), RecordError> {
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    let ticket = undoing.id()?;
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(link)) => {
            let link: LinkedPullRequest = read(link.clone())?;
            check_done(link::remove_pull_request(transaction, link.id)?)?;
            operation.linked_pull_request(ticket, &link, false)?;
            undoing.touch(ticket)
        }
        (Action::Delete, Some(link), _) => {
            let link: LinkedPullRequest = read(link.clone())?;
            ticket::tracker_of(transaction, ticket)?;
            let project = undoing.at.project.ok_or(RecordError::ChangeStays)?;
            codebase::check(transaction, project, link.codebase_id)?;
            check_done(link::insert_pull_request(transaction, ticket, &link)?)?;
            operation.linked_pull_request(ticket, &link, true)?;
            undoing.touch(ticket)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
