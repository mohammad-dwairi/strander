//! What is around the items: projects, folders and their order, reminders, announcements, and what an app did before.

use serde_json::{Value, json};
use strander_core::records::{
    Activity, ActivityOfPlace, Announcement, AnnouncementDetails, AppName, Colour, Did, Folder,
    MOST_REMINDERS, Project, ProjectDetails, RecordError, Records, Reminder, ReminderDetails,
    Whereabouts,
};
use strander_core::values::{Day, DayTime, Id};

use crate::access::is_of;

use super::arguments::{
    ChangeAnnouncement, ChangeProject, ChangeReminder, CreateFolder, CreateProject, CreateReminder,
    ListChanges, Move, OneChange, PinRecord, PostAnnouncement, RenameFolder, SortFolder,
};
use super::place::{self, Place};
use super::reading::moment;
use super::writing::{line, text};
use super::{Done, Refusal, WorkPlace};

/// The most changes of an answer, and how many of the last ones an app can take back.
const MOST_CHANGES: usize = 100;
const MOST_LOOKED_AT: usize = 1000;

pub(super) async fn create_project(
    records: &Records,
    takes: CreateProject,
) -> Result<Done, Refusal> {
    let Place { workspace, .. } = place::place(records, None, Some(&takes.workspace)).await?;
    let details = ProjectDetails {
        name: line("name", &takes.name)?,
        description: text("description", takes.description.as_deref())?,
    };
    let id = Id::new();
    let mut project = records.create_project(workspace, id, details).await?;
    if let Some(color) = takes.color {
        let (details, colour) = (project.details, Colour::from(color));
        project = records
            .change_project(workspace, id, project.revision, details, colour)
            .await?;
    }
    Ok(saved_project(&project))
}

pub(super) async fn change_project(
    records: &Records,
    takes: ChangeProject,
) -> Result<Done, Refusal> {
    let Place { workspace, .. } = place::place(records, Some(&takes.id), None).await?;
    let id = place::id("id", &takes.id)?;
    let project = (records.list_projects(workspace).await?.into_iter())
        .find(|project| project.id == id)
        .ok_or(RecordError::ProjectNotFound)?;
    let mut details = project.details;
    if let Some(name) = &takes.name {
        details.name = line("name", name)?;
    }
    if let Some(description) = &takes.description {
        details.description = text("description", Some(description))?;
    }
    let colour = takes.color.map_or(project.colour, Colour::from);
    let project = records
        .change_project(workspace, id, takes.revision, details, colour)
        .await?;
    Ok(saved_project(&project))
}

fn saved_project(project: &Project) -> Done {
    let place = ActivityOfPlace::Project {
        id: project.id,
        title: project.details.name.as_str().to_owned(),
    };
    Done::at(
        describe_project(project),
        WorkPlace {
            workspace_id: project.workspace_id,
            project_id: Some(project.id),
            place,
        },
    )
}

pub(super) fn describe_project(project: &Project) -> Value {
    json!({
        "id": project.id,
        "name": project.details.name,
        "description": project.details.description,
        "color": project.colour,
        "revision": project.revision,
    })
}

pub(super) async fn create_folder(records: &Records, takes: CreateFolder) -> Result<Done, Refusal> {
    let at = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let parent = optional("in_folder", takes.in_folder.as_deref())?;
    let name = line("name", &takes.name)?;
    let folder = records
        .create_folder(at.workspace, at.project, Id::new(), parent, name)
        .await?;
    Ok(saved_folder(at, &folder))
}

pub(super) async fn rename_folder(records: &Records, takes: RenameFolder) -> Result<Done, Refusal> {
    let at = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = place::id("folder", &takes.folder)?;
    let name = line("name", &takes.name)?;
    let folder = records
        .change_folder(at.workspace, at.project, id, takes.revision, name)
        .await?;
    Ok(saved_folder(at, &folder))
}

pub(super) async fn sort_folder(records: &Records, takes: SortFolder) -> Result<Done, Refusal> {
    let at = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = optional("folder", takes.folder.as_deref())?;
    records.sort_folder(at.workspace, at.project, id).await?;
    let place = match id {
        Some(id) => folder_place(records, at, id).await?,
        None => top_of(records, at).await?,
    };
    Ok(Done::at(json!({ "sorted": true }), place))
}

pub(super) async fn move_record(records: &Records, takes: Move) -> Result<Done, Refusal> {
    let at = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = place::id("id", &takes.id)?;
    let folder = optional("into_folder", takes.into_folder.as_deref())?;
    let before = optional("before", takes.before.as_deref())?;
    let folders = records.list_folders(at.workspace, at.project).await?;
    let items = records.list_items(at.workspace, at.project).await?;
    // The core puts it at the end when what it is to stand before is not there, and an app is told instead.
    if let Some(before) = before {
        let is_there = (folders.iter()).any(|one| one.id == before && one.parent_id == folder)
            || (items.iter()).any(|one| one.id == before && one.folder_id == folder);
        if !is_there || before == id {
            return Err(Refusal::new(
                "`before` has to be something else that is in `into_folder`, or at the top level without one.",
            ));
        }
    }
    let about = if folders.iter().any(|one| one.id == id) {
        records
            .move_folder(at.workspace, at.project, id, folder, before)
            .await?;
        folder_place(records, at, id).await?
    } else if let Some(item) = items.iter().find(|one| one.id == id) {
        records
            .move_item(at.workspace, at.project, id, folder, before)
            .await?;
        WorkPlace {
            workspace_id: at.workspace,
            project_id: at.project,
            place: ActivityOfPlace::Item {
                id,
                kind: item.kind,
                title: item.title.as_str().to_owned(),
            },
        }
    } else {
        return Err(Refusal::new(
            "There is no such item and no such folder there. A thing moves within its project, or among what is in no project of its workspace. Only the person moves it to another one. change_ticket moves a ticket.",
        ));
    };
    Ok(Done::at(json!({ "moved": true }), about))
}

pub(super) async fn create_reminder(
    records: &Records,
    takes: CreateReminder,
) -> Result<Done, Refusal> {
    let Place { workspace, .. } = place::personal(records).await?;
    // Of a full list the core lets go of one that is done, and an app deletes nothing.
    if records.list_reminders(workspace).await?.len() >= MOST_REMINDERS {
        return Err(RecordError::TooManyReminders.into());
    }
    let details = ReminderDetails {
        text: line("text", &takes.text)?,
        day: day("day", &takes.day)?,
        time: time(takes.time.as_deref().unwrap_or_default())?,
    };
    let reminder = records
        .create_reminder(workspace, Id::new(), details)
        .await?;
    Ok(saved_reminder(workspace, &reminder))
}

pub(super) async fn change_reminder(
    records: &Records,
    takes: ChangeReminder,
) -> Result<Done, Refusal> {
    let Place { workspace, .. } = place::personal(records).await?;
    let id = place::id("reminder", &takes.reminder)?;
    let reminder = (records.list_reminders(workspace).await?.into_iter())
        .find(|reminder| reminder.id == id)
        .ok_or(RecordError::ReminderNotFound)?;
    let mut details = reminder.details;
    if let Some(text) = &takes.text {
        details.text = line("text", text)?;
    }
    if let Some(given) = &takes.day {
        details.day = day("day", given)?;
    }
    if let Some(given) = &takes.time {
        details.time = time(given)?;
    }
    let is_done = takes.is_done.unwrap_or(reminder.done_at.is_some());
    let reminder = records
        .change_reminder(workspace, id, takes.revision, details, is_done)
        .await?;
    Ok(saved_reminder(workspace, &reminder))
}

fn saved_reminder(workspace: Id, reminder: &Reminder) -> Done {
    let place = ActivityOfPlace::Reminder {
        id: reminder.id,
        title: reminder.details.text.as_str().to_owned(),
    };
    Done::at(
        describe_reminder(reminder),
        WorkPlace {
            workspace_id: workspace,
            project_id: None,
            place,
        },
    )
}

pub(super) fn describe_reminder(reminder: &Reminder) -> Value {
    json!({
        "id": reminder.id,
        "text": reminder.details.text,
        "day": reminder.details.day,
        "time": reminder.details.time,
        "is_done": reminder.done_at.is_some(),
        "revision": reminder.revision,
    })
}

/// Puts an item or a tracker on a home page, or takes it from there.
pub(super) async fn pin(
    records: &Records,
    takes: PinRecord,
    is_pinned: bool,
) -> Result<Done, Refusal> {
    let id = place::id("id", &takes.id)?;
    let about = if let Some(Whereabouts::Tracker(at)) = records.whereabouts(id).await? {
        let tracker = records.read_board(at).await?.tracker;
        WorkPlace {
            workspace_id: at.workspace_id,
            project_id: Some(at.project_id),
            place: ActivityOfPlace::Tracker {
                id,
                title: tracker.details.name.as_str().to_owned(),
            },
        }
    } else {
        let at = place::item(records, &takes.id).await?;
        let item = records.read_item(at.workspace, at.project, at.id).await?;
        super::writing::place_of(at.workspace, &item)
    };
    let (workspace, project) = (about.workspace_id, about.project_id);
    (records
        .set_pin(workspace, project, id, takes.page.into(), is_pinned)
        .await)?;
    Ok(Done::at(json!({ "pinned": is_pinned }), about))
}

pub(super) async fn post_announcement(
    records: &Records,
    takes: PostAnnouncement,
) -> Result<Done, Refusal> {
    let at = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let details = AnnouncementDetails {
        title: line("title", &takes.title)?,
        text: text("text", takes.text.as_deref())?,
    };
    let announcement = records
        .create_announcement(at.workspace, at.project, Id::new(), details)
        .await?;
    Ok(saved_announcement(at, &announcement))
}

pub(super) async fn change_announcement(
    records: &Records,
    takes: ChangeAnnouncement,
) -> Result<Done, Refusal> {
    let at = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let id = place::id("announcement", &takes.announcement)?;
    let announcements = records.list_announcements(at.workspace, at.project).await?;
    let mut details = (announcements.into_iter())
        .find(|announcement| announcement.id == id)
        .ok_or(RecordError::AnnouncementNotFound)?
        .details;
    if let Some(title) = &takes.title {
        details.title = line("title", title)?;
    }
    if let Some(given) = &takes.text {
        details.text = text("text", Some(given))?;
    }
    let announcement = records
        .change_announcement(at.workspace, at.project, id, takes.revision, details)
        .await?;
    Ok(saved_announcement(at, &announcement))
}

fn saved_announcement(at: Place, announcement: &Announcement) -> Done {
    let place = ActivityOfPlace::Announcement {
        id: announcement.id,
        title: announcement.details.title.as_str().to_owned(),
    };
    Done::at(
        describe_announcement(announcement),
        WorkPlace {
            workspace_id: at.workspace,
            project_id: at.project,
            place,
        },
    )
}

pub(super) fn describe_announcement(announcement: &Announcement) -> Value {
    let by = (announcement.author_app.as_ref()).map_or("a person", |app| app.as_str());
    json!({
        "id": announcement.id,
        "title": announcement.details.title,
        "text": announcement.details.text,
        "by": by,
        "posted": moment(announcement.created_at),
        "revision": announcement.revision,
    })
}

pub(super) async fn changes(records: &Records, takes: ListChanges) -> Result<Done, Refusal> {
    let at = place::place(
        records,
        takes.project.as_deref(),
        takes.workspace.as_deref(),
    )
    .await?;
    let all = records
        .list_activity(at.workspace, at.project, MOST_CHANGES)
        .await?;
    let all = all.iter().map(|one| {
        json!({
            "change": one.id,
            "by": one.app.as_ref().map_or("the person", |app| app.as_str()),
            "at": moment(one.at),
            "to": one.place,
            "did": one.did,
            "is_undone": one.undone_by.is_some(),
        })
    });
    Ok(Done::read(json!({ "changes": all.collect::<Vec<_>>() })))
}

/// A change that is listed, with its workspace.
async fn listed(records: &Records, id: u32) -> Result<(Id, Activity), Refusal> {
    for workspace in records.list_workspaces().await? {
        let all = records
            .list_activity(workspace.id, None, MOST_LOOKED_AT)
            .await?;
        if let Some(one) = all.into_iter().find(|one| one.id == id) {
            return Ok((workspace.id, one));
        }
    }
    Err(Refusal::new(
        "There is no such change any more. list_changes has the last ones.",
    ))
}

pub(super) async fn read_change(records: &Records, takes: OneChange) -> Result<Done, Refusal> {
    let (workspace, change) = listed(records, takes.change).await?;
    let text = records.read_change(workspace, change.id).await?;
    let text = text.ok_or_else(|| Refusal::new("This change changed no text."))?;
    Ok(Done::read(
        json!({ "to": change.place, "states": text.states }),
    ))
}

/// Takes back a change of the app itself, by the rules of the core: never over what somebody did since.
pub(super) async fn undo(
    records: &Records,
    app: &AppName,
    takes: OneChange,
) -> Result<Done, Refusal> {
    let (workspace, change) = listed(records, takes.change).await?;
    if (change.app.as_ref()).is_none_or(|by| !is_of(by, app)) {
        return Err(Refusal::new(
            "This change is not yours. You can take back your own, and the person every one, in Activity.",
        ));
    }
    records.undo_change(workspace, change.id).await?;
    let done = json!({ "undone": true });
    // What was created is gone now, so there is nothing to lead to.
    if change.did == Did::Create {
        return Ok(Done::gone(done));
    }
    let about = WorkPlace {
        workspace_id: workspace,
        project_id: change.project_id,
        place: change.place,
    };
    Ok(Done::at(done, about))
}

async fn folder_place(records: &Records, at: Place, id: Id) -> Result<WorkPlace, Refusal> {
    let folders = records.list_folders(at.workspace, at.project).await?;
    let folder =
        (folders.iter().find(|folder| folder.id == id)).ok_or(RecordError::FolderNotFound)?;
    Ok(place_of_folder(at, folder))
}

fn place_of_folder(at: Place, folder: &Folder) -> WorkPlace {
    WorkPlace {
        workspace_id: at.workspace,
        project_id: at.project,
        place: ActivityOfPlace::Folder {
            id: folder.id,
            title: folder.name.as_str().to_owned(),
        },
    }
}

fn saved_folder(at: Place, folder: &Folder) -> Done {
    Done::at(describe_folder(folder), place_of_folder(at, folder))
}

pub(super) fn describe_folder(folder: &Folder) -> Value {
    json!({ "id": folder.id, "name": folder.name, "in": folder.parent_id, "place": folder.place, "revision": folder.revision })
}

/// The top level of a project, or of a workspace itself.
async fn top_of(records: &Records, at: Place) -> Result<WorkPlace, Refusal> {
    let projects = records.list_projects(at.workspace).await?;
    let project = projects
        .iter()
        .find(|project| Some(project.id) == at.project);
    Ok(WorkPlace {
        workspace_id: at.workspace,
        project_id: at.project,
        place: project.map_or(ActivityOfPlace::Workspace, |project| {
            ActivityOfPlace::Project {
                id: project.id,
                title: project.details.name.as_str().to_owned(),
            }
        }),
    })
}

fn optional(field: &str, given: Option<&str>) -> Result<Option<Id>, Refusal> {
    given.map(|given| place::id(field, given)).transpose()
}

/// The time that an app gave, or none for an empty text.
fn time(given: &str) -> Result<Option<DayTime>, Refusal> {
    if given.is_empty() {
        return Ok(None);
    }
    Refusal::of(
        "time",
        DayTime::parse(given).ok_or("it is no time such as 09:30, from 00:00 to 23:59"),
    )
    .map(Some)
}

pub(super) fn day(field: &str, given: &str) -> Result<Day, Refusal> {
    Refusal::of(
        field,
        Day::parse(given).ok_or("it is no day such as 2027-01-11"),
    )
}
