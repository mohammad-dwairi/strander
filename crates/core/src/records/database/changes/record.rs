use serde::{Deserialize, Serialize};

use crate::foundation::values::Id;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(in crate::records) enum Record {
    Workspace,
    Project,
    Folder,
    Item,
    /// What a document said once, whose id it has.
    Version,
    Link,
    Reminder,
    PinnedNote,
    /// Between a home page and an item or a tracker, whose id it has.
    Pin,
    Question,
    Codebase,
    LinkedFolder,
    Review,
    /// What a review says of some lines.
    ReviewComment,
    Tracker,
    Column,
    Sprint,
    Ticket,
    Criterion,
    Comment,
    Attachment,
    /// Between a ticket and an item.
    Reference,
    /// Between a ticket and a pull request on GitHub.
    PullRequest,
    /// That a project, or a workspace itself, is open to AI apps.
    AiAccess,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(in crate::records) enum Action {
    Create,
    Change,
    Move,
    Sort,
    Delete,
}

/// Where a folder or an item is: in which folder, and right before what there. It is what a move is asked for with, so
/// that a move can be done again, or back, whatever else has moved since.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(in crate::records) struct Spot {
    pub(in crate::records) folder_id: Option<Id>,
    pub(in crate::records) before_id: Option<Id>,
}

/// The same when it was in another place before, of another project or workspace. Such a move does not go back by itself,
/// because what it was linked with there is not any more.
#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub(in crate::records) struct FarSpot {
    pub(in crate::records) workspace_id: Id,
    pub(in crate::records) project_id: Option<Id>,
    pub(in crate::records) folder_id: Option<Id>,
}
