//! The trackers themselves: a new one, what it and its columns are called, and its sprints. What is on them is in
//! [`tickets`](super::tickets).

use serde_json::{Value, json};
use strander_core::records::{
    ActivityOfPlace, Board, RecordError, Records, Sprint, SprintDays, SprintDetails, SprintState,
    Tracker, TrackerAt, TrackerDetails, TrackerKey,
};
use strander_core::values::{Id, Line};

use super::arguments::{ChangeSprint, ChangeTracker, CreateTracker, FinishSprint, PlanSprint};
use super::tickets::column;
use super::writing::{line, text};
use super::{Done, Refusal, WorkPlace, place};

pub(super) async fn create(records: &Records, takes: CreateTracker) -> Result<Done, Refusal> {
    let place = place::place(records, Some(&takes.project), None).await?;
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
    let at = place::tracker(records, &takes.id).await?;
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

pub(super) async fn plan_sprint(records: &Records, takes: PlanSprint) -> Result<Done, Refusal> {
    let at = place::tracker(records, &takes.tracker).await?;
    check_sprints(&records.read_board(at).await?.tracker)?;
    let details = SprintDetails {
        goal: text("goal", takes.goal.as_deref())?,
        days: days(None, takes.first_day, takes.last_day)?,
    };
    records.create_sprint(at, Id::new(), details).await?;
    saved(records, at).await
}

pub(super) async fn change_sprint(records: &Records, takes: ChangeSprint) -> Result<Done, Refusal> {
    let at = place::tracker(records, &takes.tracker).await?;
    let board = records.read_board(at).await?;
    check_sprints(&board.tracker)?;
    let sprint = sprint(&board, takes.sprint)?;
    if sprint.state == SprintState::Finished {
        return Err(Refusal::new(
            "This sprint is finished, so it stays as it is.",
        ));
    }
    let details = SprintDetails {
        goal: match &takes.goal {
            Some(goal) => text("goal", Some(goal))?,
            None => sprint.details.goal.clone(),
        },
        days: days(sprint.details.days.clone(), takes.first_day, takes.last_day)?,
    };
    if takes.start.unwrap_or(false) {
        if details.days.is_none() {
            return Err(Refusal::new(
                "A sprint that starts needs its `first_day` and its `last_day`.",
            ));
        }
        records
            .start_sprint(at, sprint.id, takes.revision, details)
            .await?;
    } else {
        records
            .change_sprint(at, sprint.id, takes.revision, details)
            .await?;
    }
    saved(records, at).await
}

pub(super) async fn finish_sprint(records: &Records, takes: FinishSprint) -> Result<Done, Refusal> {
    let at = place::tracker(records, &takes.tracker).await?;
    let board = records.read_board(at).await?;
    check_sprints(&board.tracker)?;
    let id = sprint(&board, takes.sprint)?.id;
    let next = takes.unfinished_into.map(|number| sprint(&board, number));
    let next = next.transpose()?.map(|next| next.id);
    let finished = records.finish_sprint(at, id, next).await?;
    let mut done = saved(records, at).await?;
    done.value["finished"] = json!({ "sprint": finished.sprint_number, "result": finished.result });
    Ok(done)
}

fn sprint(board: &Board, number: u32) -> Result<&Sprint, Refusal> {
    let found = (board.sprints.iter()).find(|sprint| sprint.sprint_number == number);
    found.ok_or_else(|| Refusal::new("The tracker has no such sprint. read_tracker has them."))
}

fn check_sprints(tracker: &Tracker) -> Result<(), Refusal> {
    match tracker.details.uses_sprints {
        true => Ok(()),
        false => Err(Refusal::new(
            "This tracker is a board without sprints. change_tracker can turn them on, when the person wants them.",
        )),
    }
}

/// The days of a sprint, of which each that is not given stays.
fn days(
    known: Option<SprintDays>,
    first: Option<String>,
    last: Option<String>,
) -> Result<Option<SprintDays>, Refusal> {
    if first.is_none() && last.is_none() {
        return Ok(known);
    }
    let known = known.map_or(Value::Null, |days| json!(days));
    let day =
        |given: Option<String>, name: &str| given.map_or_else(|| known[name].clone(), Value::from);
    let (first, last) = (day(first, "first"), day(last, "last"));
    if first.is_null() || last.is_null() {
        return Err(Refusal::new(
            "A sprint has both a `first_day` and a `last_day`, or none.",
        ));
    }
    serde_json::from_value(json!({ "first": first, "last": last }))
        .map(Some)
        .map_err(|_| {
            Refusal::new(
                "`first_day` and `last_day` are days such as 2027-01-11, and the last one is not before the first.",
            )
        })
}

/// What an app needs to go on with a tracker.
async fn saved(records: &Records, at: TrackerAt) -> Result<Done, Refusal> {
    let board = records.read_board(at).await?;
    let mut says = describe(&board);
    if board.tracker.details.uses_sprints {
        says["sprints"] = (board.sprints.iter())
            .filter(|sprint| sprint.state != SprintState::Finished)
            .map(describe_sprint)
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

pub(super) fn describe_sprint(sprint: &Sprint) -> Value {
    json!({
        "sprint": sprint.sprint_number,
        "revision": sprint.revision,
        "state": sprint.state,
        "goal": sprint.details.goal,
        "days": sprint.details.days,
    })
}
