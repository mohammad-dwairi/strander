//! The trackers themselves: a new one, what it and its columns are called, and its sprints. What is on them is in
//! [`tickets`](super::tickets).

pub(super) mod sprints;

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{
    ActivityOfPlace, Board, Column, RecordError, Records, SprintState, Tracker, TrackerAt,
    TrackerDetails, TrackerKey,
};

use super::done::Done;
use super::given::line;
use super::places::{self, WorkPlace};
use super::refusal::Refusal;

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct CreateTracker {
    /// The id of the project it goes into.
    pub(super) project: String,
    /// Its name, in one line of at most 80 characters, such as Payments.
    pub(super) name: String,
    /// What the names of its tickets begin with, as PAY in PAY-12: two to six capital letters and digits, and no other tracker of
    /// the workspace has it. It never changes.
    pub(super) key: String,
    /// Whether the work is planned in sprints, with a backlog. Without them everything is on the board. Ask the person when it is
    /// not clear.
    pub(super) uses_sprints: bool,
}

/// A new name of a column.
#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct GivenColumn {
    /// What the column is called now.
    column: String,
    /// What it is called from now on, in at most 40 characters.
    name: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeTracker {
    /// The id of the tracker.
    pub(super) id: String,
    /// The revision that you read last.
    pub(super) revision: u32,
    /// Its new name.
    #[serde(default)]
    pub(super) name: Option<String>,
    /// Whether the work is planned in sprints from now on.
    #[serde(default)]
    pub(super) uses_sprints: Option<bool>,
    /// The columns that get another name. What each one means stays.
    #[serde(default)]
    pub(super) rename_columns: Option<Vec<GivenColumn>>,
}

pub(super) fn column(tracker: &Tracker, name: &str) -> Result<Id, Refusal> {
    let is_named = |column: &&Column| {
        column.name.as_str().to_lowercase() == name.trim().to_lowercase()
            || column.id.to_string() == name
    };
    let found = tracker.columns.iter().find(is_named);
    found.map(|column| column.id).ok_or_else(|| {
        let names: Vec<_> = tracker
            .columns
            .iter()
            .map(|column| column.name.as_str())
            .collect();
        Refusal(format!(
            "The tracker has no such column. It has: {}.",
            names.join(", ")
        ))
    })
}

pub(super) async fn create(records: &Records, takes: CreateTracker) -> Result<Done, Refusal> {
    let place = places::place(records, Some(&takes.project), None).await?;
    let project_id = (place.project).ok_or_else(|| Refusal::new("A tracker is in a project."))?;
    let key = TrackerKey::parse(takes.key.trim()).ok_or(
        "it is two to six capital letters and digits, of which the first is a letter, such as PAY",
    );
    let key = Refusal::of("key", key)?;
    let details = TrackerDetails {
        name: line("name", &takes.name)?,
        uses_sprints: takes.uses_sprints,
    };
    let at = TrackerAt {
        workspace_id: place.workspace,
        project_id,
        id: Id::new(),
    };
    records.create_tracker(at, key, details).await?;
    saved(records, at).await
}

pub(super) async fn change(records: &Records, takes: ChangeTracker) -> Result<Done, Refusal> {
    let at = places::tracker(records, &takes.id).await?;
    let tracker = records.read_board(at).await?.tracker;
    if tracker.revision != takes.revision {
        return Err(RecordError::TrackerChanged.into());
    }
    // All of it is checked before anything is changed.
    let mut names: Vec<_> = (tracker.columns.iter())
        .map(|column| (column.id, column.name.clone()))
        .collect();
    let mut renamed: Vec<(Id, Line<40>)> = Vec::new();
    for given in takes.rename_columns.unwrap_or_default() {
        let id = column(&tracker, &given.column)?;
        let name: Line<40> = line("rename_columns", &given.name)?;
        for (other, known) in &mut names {
            if *other == id {
                *known = name.clone();
            }
        }
        renamed.push((id, name));
    }
    let is_twice = (names.iter().enumerate()).any(|(at, (_, name))| {
        let name = name.as_str().to_lowercase();
        (names[..at].iter()).any(|(_, other)| other.as_str().to_lowercase() == name)
    });
    if !renamed.is_empty() && is_twice {
        return Err(Refusal::new(
            "Two columns of a tracker cannot have the same name.",
        ));
    }
    let details = TrackerDetails {
        name: match &takes.name {
            Some(name) => line("name", name)?,
            None => tracker.details.name.clone(),
        },
        uses_sprints: takes.uses_sprints.unwrap_or(tracker.details.uses_sprints),
    };

    if details != tracker.details {
        records.change_tracker(at, takes.revision, details).await?;
    }
    for (id, name) in renamed {
        records.rename_column(at, id, name).await?;
    }
    saved(records, at).await
}

/// What an app needs to go on with a tracker.
async fn saved(records: &Records, at: TrackerAt) -> Result<Done, Refusal> {
    let board = records.read_board(at).await?;
    let mut says = describe(&board);
    if board.tracker.details.uses_sprints {
        says["sprints"] = (board.sprints.iter())
            .filter(|sprint| sprint.state != SprintState::Finished)
            .map(sprints::describe)
            .collect();
    }
    let about = WorkPlace {
        workspace_id: at.workspace_id,
        project_id: Some(at.project_id),
        place: ActivityOfPlace::Tracker {
            id: at.id,
            title: board.tracker.details.name.as_str().to_owned(),
        },
    };
    Ok(Done::at(says, about))
}

/// What a tracker is, without its sprints and its tickets.
pub(super) fn describe(board: &Board) -> Value {
    let tracker = &board.tracker;
    let columns = tracker.columns.iter();
    let columns = columns.map(|column| json!({ "name": column.name, "means": column.meaning }));
    json!({
        "id": tracker.id,
        "key": tracker.key,
        "name": tracker.details.name,
        "revision": tracker.revision,
        "uses_sprints": tracker.details.uses_sprints,
        "columns": columns.collect::<Vec<_>>(),
    })
}
