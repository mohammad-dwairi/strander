//! The comments of a ticket, each with its author.

use schemars::JsonSchema;
use serde::Deserialize;
use strander_core::foundation::values::Id;
use strander_core::records::{AppName, CommentText, Records};

use super::done;
use crate::access::is_of;
use crate::actions::done::Done;
use crate::actions::given::text;
use crate::actions::places;
use crate::actions::refusal::Refusal;
use crate::open::OpenNow;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CommentOnTicket {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// The comment, as Markdown.
    pub(in crate::actions) text: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeComment {
    /// The name of the ticket, such as PAY-12, or its id.
    pub(in crate::actions) ticket: String,
    /// The id of the comment, which read_ticket gives.
    pub(in crate::actions) comment: String,
    /// The revision of the comment that you read last.
    pub(in crate::actions) revision: u32,
    /// The whole new comment, as Markdown.
    pub(in crate::actions) text: String,
}

pub(in crate::actions) async fn add(
    records: &Records,
    open: Option<&OpenNow>,
    takes: CommentOnTicket,
) -> Result<Done, Refusal> {
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
    let comment = Refusal::of(
        "text",
        CommentText::try_from(text("text", Some(&takes.text))?),
    )?;
    let ticket = records.add_comment(at, id, Id::new(), comment).await?;
    done(records, at, &ticket).await
}

pub(in crate::actions) async fn change(
    records: &Records,
    open: Option<&OpenNow>,
    app: &AppName,
    takes: ChangeComment,
) -> Result<Done, Refusal> {
    let (at, id) = places::ticket(records, open, &takes.ticket).await?;
    let comment = places::id("comment", &takes.comment)?;
    let ticket = records.read_ticket(at, id).await?;
    let known = (ticket.comments.iter().find(|one| one.id == comment))
        .ok_or_else(|| Refusal::new("The ticket has no such comment. read_ticket has them."))?;
    // It stays under the name of its author, so nobody else puts words into it.
    if (known.author_app.as_ref()).is_none_or(|author| !is_of(author, app)) {
        return Err(Refusal::new(
            "This comment is not yours. Write one of your own with comment_on_ticket.",
        ));
    }
    let said = text("text", Some(&takes.text))?;
    let said = Refusal::of("text", CommentText::try_from(said))?;
    let change = records.change_comment(at, id, comment, takes.revision, said);
    done(records, at, &change.await?).await
}
