//! What an app means with an id or with the name of a ticket.

mod work;

use strander_core::foundation::values::Id;
use strander_core::records::{Records, TrackerAt, TrackerKey, Whereabouts};

use super::refusal::Refusal;
use crate::open::OpenNow;
pub use work::WorkPlace;
pub(crate) use work::find_place;
pub(super) use work::{name_of, of_item, of_ticket};

/// What an app is told that asks for something of Personal and may not use it.
pub(super) const KEPT_BACK: &str = "Personal is the person's own workspace, which they see as Home, and they have not let you use it: its projects, documents, scratches \
and reminders. They can turn it on for you in Strander, under AI access in the menu of the gear. Ask them for it only when what they want needs it.";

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

pub(super) fn optional(field: &str, given: Option<&str>) -> Result<Option<Id>, Refusal> {
    given.map(|given| id(field, given)).transpose()
}

/// Personal, which the person has to have opened to the app.
pub(super) async fn personal(records: &Records) -> Result<Place, Refusal> {
    let workspaces = records.list_workspaces().await?;
    let personal = workspaces.iter().find(|workspace| workspace.is_personal);
    Ok(Place {
        workspace: personal.ok_or_else(|| Refusal::new(KEPT_BACK))?.id,
        project: None,
    })
}

/// The project of this id, or the workspace of that one itself. Which of the two is meant has to be said.
pub(super) async fn place(
    records: &Records,
    project: Option<&str>,
    workspace: Option<&str>,
) -> Result<Place, Refusal> {
    match (project, workspace) {
        (Some(text), None) => {
            let (workspace, id) = self::project(records, "project", text).await?;
            Ok(Place {
                workspace,
                project: Some(id),
            })
        }
        (None, Some(text)) => Ok(Place {
            workspace: self::workspace(records, text).await?,
            project: None,
        }),
        _ => Err(Refusal::new(
            "Give either `project`, or `workspace` for what is in no project of it.",
        )),
    }
}

/// The project of the id in `field`, behind its workspace.
pub(super) async fn project(
    records: &Records,
    field: &str,
    text: &str,
) -> Result<(Id, Id), Refusal> {
    match records.whereabouts(id(field, text)?).await? {
        Some(Whereabouts::Project { workspace, id }) => Ok((workspace, id)),
        _ => Err(Refusal::new(
            "There is no project with this id that you may use. list_projects has them all. The id of a workspace goes into `workspace`.",
        )),
    }
}

pub(super) async fn workspace(records: &Records, text: &str) -> Result<Id, Refusal> {
    let id = id("workspace", text)?;
    let workspaces = records.list_workspaces().await?;
    match workspaces.iter().any(|workspace| workspace.id == id) {
        true => Ok(id),
        false => Err(Refusal::new(
            "There is no workspace with this id that you may use. list_projects has them all. The id of a project goes into `project`.",
        )),
    }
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
pub(crate) async fn ticket(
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
