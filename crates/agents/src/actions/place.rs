//! What an app means with an id or with the name of a ticket.

use strander_core::records::{Records, TrackerAt, TrackerKey, Whereabouts};
use strander_core::values::Id;

use super::Refusal;
use crate::open::OpenNow;

/// Where items are: in a project, or in a workspace itself.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(super) struct Place {
    pub(super) workspace: Id,
    pub(super) project: Option<Id>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(super) struct ItemAt {
    pub(super) workspace: Id,
    pub(super) project: Option<Id>,
    pub(super) id: Id,
}

pub(super) enum Record {
    Item(ItemAt),
    Ticket(TrackerAt, Id),
}

pub(super) fn id(field: &str, text: &str) -> Result<Id, Refusal> {
    Id::parse(text).ok_or_else(|| {
        Refusal(format!(
            "`{field}` is no id. An id comes from Strander, and is never made up."
        ))
    })
}

/// The project or the workspace with the id `text`.
pub(super) async fn place(records: &Records, text: &str) -> Result<Place, Refusal> {
    let id = id("place", text)?;
    if let Some(Whereabouts::Project { workspace, id }) = records.whereabouts(id).await? {
        let project = Some(id);
        return Ok(Place { workspace, project });
    }
    let workspaces = records.list_workspaces().await?;
    if workspaces.iter().any(|workspace| workspace.id == id) {
        let (workspace, project) = (id, None);
        return Ok(Place { workspace, project });
    }
    Err(Refusal::new(
        "There is no project and no workspace with this id. list_projects has them all.",
    ))
}

pub(super) async fn item(records: &Records, text: &str) -> Result<ItemAt, Refusal> {
    let id = id("id", text)?;
    match records.whereabouts(id).await? {
        Some(Whereabouts::Item {
            workspace,
            project,
            id,
        }) => Ok(ItemAt {
            workspace,
            project,
            id,
        }),
        Some(Whereabouts::Ticket { .. }) => {
            Err(Refusal::new("This is a ticket. read_ticket reads it."))
        }
        Some(Whereabouts::Tracker(_)) => {
            Err(Refusal::new("This is a tracker. read_tracker reads it."))
        }
        _ => Err(Refusal::new(
            "There is nothing with this id any more. list_contents and search find what is there.",
        )),
    }
}

pub(super) async fn tracker(records: &Records, text: &str) -> Result<TrackerAt, Refusal> {
    match records.whereabouts(id("tracker", text)?).await? {
        Some(Whereabouts::Tracker(at)) => Ok(at),
        _ => Err(Refusal::new(
            "There is no tracker with this id. list_contents has those of a project.",
        )),
    }
}

/// The ticket of a name such as `PAY-12`, or of an id. Two workspaces can both have such a name: then the one that is open
/// is meant.
pub(super) async fn ticket(
    records: &Records,
    open: Option<&OpenNow>,
    text: &str,
) -> Result<(TrackerAt, Id), Refusal> {
    let found = match (Id::parse(text), ticket_name(text)) {
        (Some(id), _) => records.whereabouts(id).await?.into_iter().collect(),
        (None, Some((key, number))) => records.tickets_named(key, number).await?,
        (None, None) => {
            return Err(Refusal::new(
                "A ticket is named as PAY-12, or by the id that Strander gave for it.",
            ));
        }
    };
    let tickets: Vec<_> = (found.into_iter())
        .filter_map(|found| match found {
            Whereabouts::Ticket { at, id } => Some((at, id)),
            _ => None,
        })
        .collect();
    let is_open = |at: &TrackerAt| open.is_some_and(|open| open.workspace_id == at.workspace_id);
    match tickets.as_slice() {
        [] => Err(Refusal::new(
            "There is no such ticket. search finds what is there.",
        )),
        [ticket] => Ok(*ticket),
        several => (several.iter().find(|(at, _)| is_open(at)).copied()).ok_or_else(|| {
            Refusal::new(
                "Two workspaces have a ticket of this name. Name it by its id, which search gives.",
            )
        }),
    }
}

/// The item or the ticket that `text` names.
pub(super) async fn record(
    records: &Records,
    open: Option<&OpenNow>,
    text: &str,
) -> Result<Record, Refusal> {
    let is_item = match Id::parse(text) {
        Some(id) => !matches!(
            records.whereabouts(id).await?,
            Some(Whereabouts::Ticket { .. })
        ),
        None => false,
    };
    if is_item {
        return item(records, text).await.map(Record::Item);
    }
    let (at, id) = ticket(records, open, text).await?;
    Ok(Record::Ticket(at, id))
}

fn ticket_name(text: &str) -> Option<(TrackerKey, u32)> {
    let (key, number) = text.trim().split_once('-')?;
    let key = TrackerKey::parse(&key.to_ascii_uppercase())?;
    Some((key, number.parse().ok()?))
}
