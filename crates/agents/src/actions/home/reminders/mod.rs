//! The reminders of the person, in Personal.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{
    ActivityOfPlace, MOST_REMINDERS, RecordError, Records, Reminder, ReminderDetails,
};

use crate::actions::done::Done;
use crate::actions::given::{day, line, time};
use crate::actions::places::{self, Place, WorkPlace};
use crate::actions::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateReminder {
    /// What to remember, in one line of at most 300 characters.
    pub(in crate::actions) text: String,
    /// The day it is for, such as 2027-01-11.
    pub(in crate::actions) day: String,
    /// The time of that day by the person's clock, such as 09:30. Without one they are notified in the morning.
    #[serde(default)]
    pub(in crate::actions) time: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeReminder {
    /// The id of the reminder.
    pub(in crate::actions) reminder: String,
    /// The revision that you read last.
    pub(in crate::actions) revision: u32,
    /// Its new text.
    #[serde(default)]
    pub(in crate::actions) text: Option<String>,
    /// The new day it is for, such as 2027-01-11.
    #[serde(default)]
    pub(in crate::actions) day: Option<String>,
    /// The new time of that day, such as 09:30, or an empty text to be without one.
    #[serde(default)]
    pub(in crate::actions) time: Option<String>,
    /// Whether it is done.
    #[serde(default)]
    pub(in crate::actions) is_done: Option<bool>,
}

pub(in crate::actions) async fn create(
    records: &Records,
    takes: CreateReminder,
) -> Result<Done, Refusal> {
    let Place { workspace, .. } = places::personal(records).await?;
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
    Ok(saved(workspace, &reminder))
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangeReminder,
) -> Result<Done, Refusal> {
    let Place { workspace, .. } = places::personal(records).await?;
    let id = places::id("reminder", &takes.reminder)?;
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
    Ok(saved(workspace, &reminder))
}

fn saved(workspace: Id, reminder: &Reminder) -> Done {
    let place = ActivityOfPlace::Reminder {
        id: reminder.id,
        title: reminder.details.text.as_str().to_owned(),
    };
    Done::at(
        describe(reminder),
        WorkPlace {
            workspace_id: workspace,
            project_id: None,
            place,
        },
    )
}

pub(in crate::actions) fn describe(reminder: &Reminder) -> Value {
    json!({
        "id": reminder.id,
        "text": reminder.details.text,
        "day": reminder.details.day,
        "time": reminder.details.time,
        "is_done": reminder.done_at.is_some(),
        "revision": reminder.revision,
    })
}
