use std::cmp::Reverse;
use std::collections::{HashMap, HashSet};

use rusqlite::{Row, Transaction, params};
use serde_json::Value;
use time::OffsetDateTime;

use super::{
    Count, DayOfWork, Finished, FinishedTicket, LateTicket, MOST_FINISHED, MOST_LATE,
    MOST_UNDER_WAY, NamedTicket, PlaceOfWork, ProjectProgress, Pulse, RunningSprint,
};
use crate::foundation::values::{Day, Id};
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Action, Actor, AppName, Record, SELECT, kept_of};
use crate::records::database::columns::{Json, Moment, Word};
use crate::records::places::workspace;
use crate::records::tracker::board::ColumnMeaning;
use crate::records::tracker::sprint::{SprintDetails, SprintState};
use crate::records::tracker::ticket::TicketKind;

/// The stories, the tasks and the bugs of a workspace, with what their column means.
const WORK: &str = "FROM tickets JOIN trackers ON trackers.id = tickets.tracker_id
    JOIN tracker_columns ON tracker_columns.id = column_id
    WHERE workspace_id = ?1 AND kind NOT IN (?2, ?3)";

/// What names a ticket.
const NAMED: &str = "project_id, tickets.tracker_id, tickets.id, kind, title,
    format('%s-%d', key, ticket_number) AS name";

/// When a ticket was finished, and the app that did it, or nothing for the person.
struct End {
    at: OffsetDateTime,
    app: Option<AppName>,
}

impl Store {
    pub(super) fn read_pulse(
        &self,
        workspace: Id,
        days: &[OffsetDateTime],
        today: Day,
    ) -> Result<Pulse, RecordError> {
        self.read(|transaction| {
            workspace::check(transaction, workspace)?;
            let ends = ends_of(transaction, workspace)?;
            let mut counted = vec![DayOfWork::default(); days.len()];
            count_changes(transaction, workspace, days, &mut counted)?;
            for end in ends.values() {
                if let Some(day) = day_of(days, end.at) {
                    add(&mut counted[day].finished, end.app.is_none());
                }
            }
            Ok(Pulse {
                days: counted,
                projects: progress(transaction, workspace)?,
                sprints: running(transaction, workspace, &ends)?,
                late: late(transaction, workspace, today)?,
                late_count: count_late(transaction, workspace, today)?,
                places: places(transaction, workspace, days)?,
                last_finished: last_finished(transaction, workspace, &ends)?,
            })
        })
    }
}

/// The place among `days` of the one that `at` is in, or nothing before the first.
fn day_of(days: &[OffsetDateTime], at: OffsetDateTime) -> Option<usize> {
    days.partition_point(|began| *began <= at).checked_sub(1)
}

fn add(count: &mut Count, by_person: bool) {
    if by_person {
        count.person += 1;
    } else {
        count.apps += 1;
    }
}

/// Counts everything that was done and not taken back. What only takes something back is no work of its own.
fn count_changes(
    transaction: &Transaction<'_>,
    workspace: Id,
    days: &[OffsetDateTime],
    counted: &mut [DayOfWork],
) -> Result<(), RecordError> {
    let Some(first) = days.first() else {
        return Ok(());
    };
    let mut done = transaction.prepare_cached(
        "SELECT at, actor FROM operations WHERE workspace_id = ?1 AND at >= ?2 AND undoes IS NULL
         AND NOT EXISTS (SELECT 1 FROM operations other WHERE other.undoes = operations.id)",
    )?;
    let mut rows = done.query(params![workspace, Moment(*first)])?;
    while let Some(row) = rows.next()? {
        let Moment(at) = row.get("at")?;
        let actor: Actor = row.get("actor")?;
        if let Some(day) = day_of(days, at) {
            add(&mut counted[day].changes, actor.app().is_none());
        }
    }
    Ok(())
}

/// When each story, task and bug that is done now was put there last. One whose change is not kept any more is left out.
fn ends_of(transaction: &Transaction<'_>, workspace: Id) -> Result<HashMap<Id, End>, RecordError> {
    let done: HashSet<Id> = transaction
        .prepare_cached(&format!("SELECT tickets.id {WORK} AND meaning = ?4"))?
        .query_map(
            params![
                workspace,
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask),
                Word(ColumnMeaning::Done)
            ],
            |row| row.get(0),
        )?
        .collect::<Result<_, _>>()?;
    let columns: HashSet<Id> = transaction
        .prepare_cached(
            "SELECT tracker_columns.id FROM tracker_columns JOIN trackers ON trackers.id = tracker_id
             WHERE workspace_id = ?1 AND meaning = ?2",
        )?
        .query_map(params![workspace, Word(ColumnMeaning::Done)], |row| {
            row.get(0)
        })?
        .collect::<Result<_, _>>()?;
    let is_done = |said: &Option<Value>| {
        said.as_ref()
            .and_then(|said| Id::parse(said["columnId"].as_str()?))
            .is_some_and(|column| columns.contains(&column))
    };
    let mut ends = HashMap::new();
    let mut changes = transaction.prepare_cached(&format!(
        "{SELECT} WHERE workspace_id = ?1 AND record = ?2 AND action IN (?3, ?4) ORDER BY operation_id, number"
    ))?;
    let of_tickets = params![
        workspace,
        Word(Record::Ticket),
        Word(Action::Create),
        Word(Action::Change)
    ];
    for kept in changes.query_map(of_tickets, kept_of)? {
        let kept = kept?;
        let Some(id) = kept.id.filter(|id| done.contains(id)) else {
            continue;
        };
        if is_done(&kept.after) && !is_done(&kept.before) {
            let app = kept.actor.app().cloned();
            ends.insert(id, End { at: kept.at, app });
        }
    }
    Ok(ends)
}

fn progress(
    transaction: &Transaction<'_>,
    workspace: Id,
) -> Result<Vec<ProjectProgress>, RecordError> {
    let projects = transaction
        .prepare_cached(&format!(
            "SELECT project_id, count(*) AS tickets, sum(meaning = ?4) AS done {WORK} GROUP BY project_id"
        ))?
        .query_map(
            params![
                workspace,
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask),
                Word(ColumnMeaning::Done)
            ],
            |row| {
                Ok(ProjectProgress {
                    project_id: row.get("project_id")?,
                    tickets: row.get("tickets")?,
                    done: row.get("done")?,
                })
            },
        )?
        .collect::<Result<_, _>>()?;
    Ok(projects)
}

fn running(
    transaction: &Transaction<'_>,
    workspace: Id,
    ends: &HashMap<Id, End>,
) -> Result<Vec<RunningSprint>, RecordError> {
    let mut sprints = Vec::new();
    let mut running = transaction.prepare_cached(
        "SELECT sprints.id, project_id, tracker_id, sprint_number, details FROM sprints
         JOIN trackers ON trackers.id = tracker_id
         WHERE workspace_id = ?1 AND uses_sprints AND state = ?2 ORDER BY sprints.number",
    )?;
    let mut rows = running.query(params![workspace, Word(SprintState::Running)])?;
    while let Some(row) = rows.next()? {
        let Json(details): Json<SprintDetails> = row.get("details")?;
        let Some(days) = details.days else {
            continue;
        };
        let sprint: Id = row.get("id")?;
        let tickets: Vec<(Id, bool)> = transaction
            .prepare_cached(&format!(
                "SELECT tickets.id, meaning = ?4 {WORK} AND sprint_id = ?5"
            ))?
            .query_map(
                params![
                    workspace,
                    Word(TicketKind::Epic),
                    Word(TicketKind::Subtask),
                    Word(ColumnMeaning::Done),
                    sprint
                ],
                |row| Ok((row.get(0)?, row.get(1)?)),
            )?
            .collect::<Result<_, _>>()?;
        sprints.push(RunningSprint {
            project_id: row.get("project_id")?,
            tracker_id: row.get("tracker_id")?,
            sprint_number: row.get("sprint_number")?,
            days,
            tickets: u32::try_from(tickets.len()).unwrap_or(u32::MAX),
            finished: (tickets.iter().filter(|(_, is_done)| *is_done))
                .map(|(id, _)| Finished {
                    at: ends.get(id).map(|end| end.at),
                })
                .collect(),
            under_way: under_way(transaction, workspace, sprint)?,
        });
    }
    Ok(sprints)
}

/// The tickets of a sprint that somebody works on, in the order of the board.
fn under_way(
    transaction: &Transaction<'_>,
    workspace: Id,
    sprint: Id,
) -> Result<Vec<NamedTicket>, RecordError> {
    let tickets = transaction
        .prepare_cached(&format!(
            "SELECT {NAMED} {WORK} AND meaning = ?4 AND sprint_id = ?5 ORDER BY tickets.place, tickets.number LIMIT ?6"
        ))?
        .query_map(
            params![
                workspace,
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask),
                Word(ColumnMeaning::Doing),
                sprint,
                MOST_UNDER_WAY
            ],
            named,
        )?
        .collect::<Result<_, _>>()?;
    Ok(tickets)
}

fn named(row: &Row<'_>) -> rusqlite::Result<NamedTicket> {
    Ok(NamedTicket {
        project_id: row.get("project_id")?,
        tracker_id: row.get("tracker_id")?,
        id: row.get("id")?,
        kind: row.get("kind").map(|Word(kind)| kind)?,
        name: row.get("name")?,
        title: row.get("title")?,
    })
}

/// Where the changes were made that `count_changes` counts. A project that is gone is no place any more.
fn places(
    transaction: &Transaction<'_>,
    workspace: Id,
    days: &[OffsetDateTime],
) -> Result<Vec<PlaceOfWork>, RecordError> {
    let Some(first) = days.first() else {
        return Ok(Vec::new());
    };
    let places = transaction
        .prepare_cached(
            "SELECT project_id, count(DISTINCT operation_id) AS amount, max(at) AS last FROM changes
             JOIN operations ON operations.id = operation_id
             WHERE workspace_id = ?1 AND at >= ?2 AND undoes IS NULL
             AND NOT EXISTS (SELECT 1 FROM operations other WHERE other.undoes = operations.id)
             AND (project_id IS NULL OR EXISTS (SELECT 1 FROM projects WHERE projects.id = project_id))
             GROUP BY project_id ORDER BY amount DESC, last DESC",
        )?
        .query_map(params![workspace, Moment(*first)], |row| {
            Ok(PlaceOfWork {
                project_id: row.get("project_id")?,
                changes: row.get("amount")?,
                at: row.get("last").map(|Moment(at)| at)?,
            })
        })?
        .collect::<Result<_, _>>()?;
    Ok(places)
}

fn last_finished(
    transaction: &Transaction<'_>,
    workspace: Id,
    ends: &HashMap<Id, End>,
) -> Result<Vec<FinishedTicket>, RecordError> {
    let mut last: Vec<_> = ends.iter().collect();
    last.sort_by_key(|(id, end)| Reverse((end.at, **id)));
    let mut ticket =
        transaction.prepare_cached(&format!("SELECT {NAMED} {WORK} AND tickets.id = ?4"))?;
    last.into_iter()
        .take(MOST_FINISHED)
        .map(|(id, end)| {
            let of_ticket = params![
                workspace,
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask),
                id
            ];
            Ok(FinishedTicket {
                ticket: ticket.query_row(of_ticket, named)?,
                at: end.at,
                app: end.app.clone(),
            })
        })
        .collect()
}

fn count_late(
    transaction: &Transaction<'_>,
    workspace: Id,
    today: Day,
) -> Result<u32, RecordError> {
    let count = transaction
        .prepare_cached(&format!(
            "SELECT count(*) {WORK} AND meaning <> ?4 AND due <= ?5"
        ))?
        .query_row(
            params![
                workspace,
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask),
                Word(ColumnMeaning::Done),
                today
            ],
            |row| row.get(0),
        )?;
    Ok(count)
}

fn late(
    transaction: &Transaction<'_>,
    workspace: Id,
    today: Day,
) -> Result<Vec<LateTicket>, RecordError> {
    let late = transaction
        .prepare_cached(&format!(
            "SELECT {NAMED}, due {WORK} AND meaning <> ?4 AND due <= ?5 ORDER BY due, tickets.number LIMIT ?6"
        ))?
        .query_map(
            params![
                workspace,
                Word(TicketKind::Epic),
                Word(TicketKind::Subtask),
                Word(ColumnMeaning::Done),
                today,
                MOST_LATE
            ],
            |row| {
                Ok(LateTicket {
                    ticket: named(row)?,
                    due: row.get("due")?,
                })
            },
        )?
        .collect::<Result<_, _>>()?;
    Ok(late)
}
