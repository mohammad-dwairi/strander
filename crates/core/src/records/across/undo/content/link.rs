use crate::foundation::values::Id;
use crate::records::RecordError;
use crate::records::across::undo::Undoing;
use crate::records::across::undo::check::check_done;
use crate::records::content::{item, link};
use crate::records::database::changes::{Action, read};

pub(in crate::records::across::undo) fn undo(undoing: &Undoing<'_>) -> Result<(), RecordError> {
    let at = undoing.at;
    let (transaction, operation, change) = (undoing.transaction, undoing.operation, undoing.change);
    match (change.action, &change.before, &change.after) {
        (Action::Create, _, Some(pair)) => {
            let [one, other]: [Id; 2] = read(pair.clone())?;
            check_done(link::remove(transaction, one, other)?)?;
            operation.linked(one, other, false)
        }
        (Action::Delete, Some(pair), _) => {
            let [one, other]: [Id; 2] = read(pair.clone())?;
            for id in [one, other] {
                item::kind_of(transaction, at, id)?;
            }
            check_done(link::insert(transaction, one, other)?)?;
            operation.linked(one, other, true)
        }
        _ => Err(RecordError::ChangeStays),
    }
}
