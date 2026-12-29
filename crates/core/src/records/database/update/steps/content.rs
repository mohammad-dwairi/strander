use rusqlite::Transaction;

use crate::records::RecordError;

/// A document says from now on where a new screen starts, in its content. One that does not say it starts them at the
/// default, so nothing is written here, and an older Strander refuses what it does not know.
pub(in crate::records::database::update) fn let_documents_be_presented(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// A canvas is a kind of item from now on. No table changes, but an older Strander cannot read one, so it refuses them all.
pub(in crate::records::database::update) fn know_canvases(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// A canvas can have the shapes of a diagram from now on. The lines of one from before are read with what they lack.
pub(in crate::records::database::update) fn know_diagrams(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// A canvas can have pages of paper from now on, and be without its dots. One from before is read with dots.
pub(in crate::records::database::update) fn know_pages(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// A project can be green, gold, orange or pink from now on. Those from before keep their colour, and an older Strander
/// refuses what it does not know.
pub(in crate::records::database::update) fn know_more_colours(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// A page of HTML is a kind of item from now on. No table changes, but an older Strander cannot read one.
pub(in crate::records::database::update) fn know_pages_of_html(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// A plan, a document and a scratch can say from now on how they look. One from before looks as the person has it for all.
pub(in crate::records::database::update) fn know_looks(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// The look of a plan, a document and a scratch can say from now on how wide it is. One from before is as wide as the person has
/// it for all.
pub(in crate::records::database::update) fn know_widths(
    _: &Transaction<'_>,
) -> Result<(), RecordError> {
    Ok(())
}

/// A plan is no kind of item any more. Those that exist are deleted for good, as the person would delete them: with their
/// links and pins, and with all that the changes say of them. A canvas that showed one shows that it is gone.
pub(in crate::records::database::update) fn drop_plans(
    transaction: &Transaction<'_>,
) -> Result<(), RecordError> {
    transaction.execute_batch(
        "UPDATE changes SET before = NULL, after = NULL WHERE record = 'item'
           AND (record_id IN (SELECT id FROM items WHERE kind = 'plan') OR after ->> '$.kind' = 'plan');
         DELETE FROM links WHERE one IN (SELECT id FROM items WHERE kind = 'plan')
           OR other IN (SELECT id FROM items WHERE kind = 'plan');
         DELETE FROM ticket_links WHERE item_id IN (SELECT id FROM items WHERE kind = 'plan');
         DELETE FROM pins WHERE item_id IN (SELECT id FROM items WHERE kind = 'plan');
         DELETE FROM items WHERE kind = 'plan';",
    )?;
    Ok(())
}
