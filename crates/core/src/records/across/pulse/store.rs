use std::cmp::Reverse;
use std::collections::HashMap;

use rusqlite::{Row, Transaction, params};
use time::OffsetDateTime;

use super::{
    Count, DayOfWork, Finished, FinishedTicket, LateTicket, MOST_FINISHED, MOST_LATE,
    MOST_UNDER_WAY, NamedTicket, PlaceOfWork, ProjectProgress, Pulse, RunningSprint,
};
use crate::foundation::values::{Day, Id};
use crate::records::RecordError;
use crate::records::database::Store;
use crate::records::database::changes::{Actor, AppName};
use crate::records::database::columns::{Json, Moment, Word};
use crate::records::tracker::sprint::SprintDetails;

/// The stories, the tasks and the bugs of a workspace, with what their column means.
const WORK: &str = "FROM tickets JOIN trackers ON trackers.id = tickets.tracker_id
    JOIN tracker_columns ON tracker_columns.id = column_id
    WHERE workspace_id = ?1 AND kind NOT IN ('epic', 'subtask')";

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
            self.check_workspace(transaction, workspace)?;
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

/// Counts everything that was done and not taken back. What only takes something back is no work of its own, and neither is
/// what is opened to AI or closed.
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
         AND NOT EXISTS (SELECT 1 FROM operations other WHERE other.undoes = operations.id)
         AND NOT EXISTS (SELECT 1 FROM changes WHERE operation_id = operations.id AND record = 'aiaccess')",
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
    let ends = transaction
        .prepare_cached(&format!(
            "WITH done (id) AS (SELECT id FROM tracker_columns WHERE meaning = 'done')
             -- Of a group, SQLite gives what else is named from the row that has the greatest number.
             SELECT record_id, max(number), at, actor FROM changes JOIN operations ON operations.id = operation_id
             WHERE record = 'ticket' AND record_id IN (SELECT tickets.id {WORK} AND meaning = 'done')
             AND action IN ('create', 'change') AND after ->> 'columnId' IN done
             AND coalesce(before ->> 'columnId', '') NOT IN done
             GROUP BY record_id"
        ))?
        .query_map([workspace], |row| {
            let actor: Actor = row.get("actor")?;
            let end = End {
                at: row.get("at").map(|Moment(at)| at)?,
                app: actor.app().cloned(),
            };
            Ok((row.get("record_id")?, end))
        })?
        .collect::<Result<_, _>>()?;
    Ok(ends)
}

fn progress(
    transaction: &Transaction<'_>,
    workspace: Id,
) -> Result<Vec<ProjectProgress>, RecordError> {
    let projects = transaction
        .prepare_cached(&format!(
            "SELECT project_id, count(*) AS tickets, sum(meaning = 'done') AS done {WORK} GROUP BY project_id"
        ))?
        .query_map([workspace], |row| {
            Ok(ProjectProgress {
                project_id: row.get("project_id")?,
                tickets: row.get("tickets")?,
                done: row.get("done")?,
            })
        })?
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
         WHERE workspace_id = ?1 AND uses_sprints AND state = 'running' ORDER BY sprints.number",
    )?;
    let mut rows = running.query([workspace])?;
    while let Some(row) = rows.next()? {
        let Json(details): Json<SprintDetails> = row.get("details")?;
        let Some(days) = details.days else {
            continue;
        };
        let sprint: Id = row.get("id")?;
        let tickets: Vec<(Id, bool)> = transaction
            .prepare_cached(&format!(
                "SELECT tickets.id, meaning = 'done' {WORK} AND sprint_id = ?2"
            ))?
            .query_map([workspace, sprint], |row| Ok((row.get(0)?, row.get(1)?)))?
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
            "SELECT {NAMED} {WORK} AND meaning = 'doing' AND sprint_id = ?2 ORDER BY tickets.place, tickets.number LIMIT ?3"
        ))?
        .query_map(params![workspace, sprint, MOST_UNDER_WAY], named)?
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
             WHERE workspace_id = ?1 AND at >= ?2 AND undoes IS NULL AND record <> 'aiaccess'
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
        transaction.prepare_cached(&format!("SELECT {NAMED} {WORK} AND tickets.id = ?2"))?;
    last.into_iter()
        .take(MOST_FINISHED)
        .map(|(id, end)| {
            Ok(FinishedTicket {
                ticket: ticket.query_row([workspace, *id], named)?,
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
            "SELECT count(*) {WORK} AND meaning <> 'done' AND due <= ?2"
        ))?
        .query_row(params![workspace, today], |row| row.get(0))?;
    Ok(count)
}

fn late(
    transaction: &Transaction<'_>,
    workspace: Id,
    today: Day,
) -> Result<Vec<LateTicket>, RecordError> {
    let late = transaction
        .prepare_cached(&format!(
            "SELECT {NAMED}, due {WORK} AND meaning <> 'done' AND due <= ?2 ORDER BY due, tickets.number LIMIT ?3"
        ))?
        .query_map(params![workspace, today, MOST_LATE], |row| {
            Ok(LateTicket {
                ticket: named(row)?,
                due: row.get("due")?,
            })
        })?
        .collect::<Result<_, _>>()?;
    Ok(late)
}
