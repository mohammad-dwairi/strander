//! The sprints of a tracker.

use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Value, json};
use strander_core::foundation::values::Id;
use strander_core::records::{
    Board, Records, Sprint, SprintDays, SprintDetails, SprintState, Tracker,
};

use crate::actions::done::Done;
use crate::actions::given::text;
use crate::actions::refusal::Refusal;
use crate::actions::{places, trackers};

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct PlanSprint {
    /// The id of the tracker.
    pub(in crate::actions) tracker: String,
    /// What is true once it is over, in at most 300 characters.
    #[serde(default)]
    pub(in crate::actions) goal: Option<String>,
    /// Its first day, such as 2027-01-11.
    #[serde(default)]
    pub(in crate::actions) first_day: Option<String>,
    /// Its last day, such as 2027-01-24.
    #[serde(default)]
    pub(in crate::actions) last_day: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct ChangeSprint {
    /// The id of the tracker.
    pub(in crate::actions) tracker: String,
    /// The number of the sprint.
    pub(in crate::actions) sprint: u32,
    /// The revision of the sprint that you read last.
    pub(in crate::actions) revision: u32,
    /// What is true once it is over, in at most 300 characters.
    #[serde(default)]
    pub(in crate::actions) goal: Option<String>,
    /// Its first day, such as 2027-01-11.
    #[serde(default)]
    pub(in crate::actions) first_day: Option<String>,
    /// Its last day, such as 2027-01-24.
    #[serde(default)]
    pub(in crate::actions) last_day: Option<String>,
    /// Whether to start it.
    #[serde(default)]
    pub(in crate::actions) start: Option<bool>,
}

#[derive(Debug, Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
pub(crate) struct FinishSprint {
    /// The id of the tracker.
    pub(in crate::actions) tracker: String,
    /// The number of the sprint.
    pub(in crate::actions) sprint: u32,
    /// The number of the planned sprint that takes what is not done. Without it, that goes to the backlog.
    #[serde(default)]
    pub(in crate::actions) unfinished_into: Option<u32>,
}

pub(in crate::actions) async fn plan(
    records: &Records,
    takes: PlanSprint,
) -> Result<Done, Refusal> {
    let at = places::tracker(records, &takes.tracker).await?;
    check_sprints(&records.read_board(at).await?.tracker)?;
    let details = SprintDetails {
        goal: text("goal", &takes.goal.unwrap_or_default())?,
        days: days(None, takes.first_day, takes.last_day)?,
    };
    records.create_sprint(at, Id::new(), details).await?;
    trackers::saved(records, at).await
}

pub(in crate::actions) async fn change(
    records: &Records,
    takes: ChangeSprint,
) -> Result<Done, Refusal> {
    let at = places::tracker(records, &takes.tracker).await?;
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
            Some(goal) => text("goal", goal)?,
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
    trackers::saved(records, at).await
}

pub(in crate::actions) async fn finish(
    records: &Records,
    takes: FinishSprint,
) -> Result<Done, Refusal> {
    let at = places::tracker(records, &takes.tracker).await?;
    let board = records.read_board(at).await?;
    check_sprints(&board.tracker)?;
    let id = sprint(&board, takes.sprint)?.id;
    let next = takes.unfinished_into.map(|number| sprint(&board, number));
    let next = next.transpose()?.map(|next| next.id);
    let finished = records.finish_sprint(at, id, next).await?;
    let mut done = trackers::saved(records, at).await?;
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

pub(in crate::actions) fn describe(sprint: &Sprint) -> Value {
    json!({
        "sprint": sprint.sprint_number,
        "revision": sprint.revision,
        "state": sprint.state,
        "goal": sprint.details.goal,
        "days": sprint.details.days,
    })
}
