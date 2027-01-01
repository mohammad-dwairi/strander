//! How the work in a workspace goes is counted from what is there and what was done.

use serde_json::{Value, from_value, json, to_value};
use strander_core::foundation::values::{Day, Line};
use strander_core::records::{
    AppName, Colour, ColumnMeaning, Pulse, RecordError, Records, TicketSpot, Tracker, TrackerAt,
    TrackerKey,
};
use time::{Duration, OffsetDateTime};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const TRACKER: usize = 0xc1;
const LAST: TicketSpot = TicketSpot { before_id: None };

const AT: fn() -> TrackerAt = || TrackerAt {
    workspace_id: id(WORKSPACE),
    project_id: id(PROJECT),
    id: id(TRACKER),
};

async fn records() -> (tempfile::TempDir, Records, Tracker) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name, None).await).unwrap();
    let details =
        from_value(json!({"name": "Checkout", "description": "", "instructions": ""})).unwrap();
    let project = records.create_project(id(WORKSPACE), id(PROJECT), details, Colour::Blue, None);
    project.await.unwrap();
    let details = from_value(json!({"name": "Work", "usesSprints": true})).unwrap();
    let tracker = records.create_tracker(AT(), TrackerKey::parse("PAY").unwrap(), details);
    let tracker = tracker.await.unwrap();
    (folder, records, tracker)
}

async fn create(records: &Records, new: usize, kind: &str, more: Value) {
    let start = json!({"kind": kind, "title": format!("Ticket {new}"), "partOf": null});
    let start = from_value(start).unwrap();
    let more = from_value(more).unwrap();
    let ticket = records.create_ticket(AT(), id(new), start, more, LAST);
    ticket.await.unwrap();
}

async fn put(records: &Records, ticket: usize, tracker: &Tracker, column: usize) {
    let into = json!([{"name": "column", "value": tracker.columns[column].id}]);
    let into = from_value(into).unwrap();
    let ticket = records.arrange_ticket(AT(), id(ticket), into, None);
    ticket.await.unwrap();
}

/// Yesterday and today, which began an hour ago.
async fn pulse(records: &Records) -> Pulse {
    let today = OffsetDateTime::now_utc() - Duration::hours(1);
    let days = vec![today - Duration::days(1), today];
    let day = Day::parse("2027-01-11").unwrap();
    records.read_pulse(id(WORKSPACE), days, day).await.unwrap()
}

#[tokio::test]
async fn should_count_what_was_finished_and_by_whom_once_for_each_ticket() {
    let (_folder, person, tracker) = records().await;
    let app = person.for_app(AppName::parse("Claude Code").unwrap());
    let done = tracker.columns.len() - 1;
    for ticket in 1..=4 {
        create(&person, ticket, "task", json!([])).await;
    }
    create(&person, 5, "epic", json!([])).await;
    put(&person, 1, &tracker, done).await;
    put(&app, 2, &tracker, done).await;
    // One that was opened again counts for who finished it last, and one that stayed open does not.
    put(&person, 3, &tracker, done).await;
    put(&person, 3, &tracker, 0).await;
    put(&app, 3, &tracker, done).await;
    put(&person, 4, &tracker, done).await;
    put(&person, 4, &tracker, 0).await;
    // An epic is no work by itself.
    put(&person, 5, &tracker, done).await;

    let pulse = pulse(&person).await;

    assert_eq!(pulse.days.len(), 2);
    assert_eq!(pulse.days[0], strander_core::records::DayOfWork::default());
    assert_eq!(
        to_value(pulse.days[1].finished).unwrap(),
        json!({"person": 1, "apps": 2})
    );
    assert_eq!(pulse.days[1].changes.apps, 2);
    assert!(pulse.days[1].changes.person > 5);
    assert_eq!(
        to_value(&pulse.projects).unwrap(),
        json!([{"projectId": id(PROJECT), "tickets": 4, "done": 3}])
    );
    let last: Vec<_> = (pulse.last_finished.iter())
        .map(|one| (one.ticket.name.as_str(), one.app.as_ref().map(Line::as_str)))
        .collect();
    assert_eq!(
        last,
        [
            ("PAY-3", Some("Claude Code")),
            ("PAY-2", Some("Claude Code")),
            ("PAY-1", None)
        ]
    );
}

#[tokio::test]
async fn should_have_what_is_late_and_the_sprints_that_run() {
    let (_folder, records, tracker) = records().await;
    let done = tracker.columns.len() - 1;
    let due = |day: &str| json!([{"name": "due", "value": day}]);
    create(&records, 1, "bug", due("2027-01-11")).await;
    create(&records, 2, "task", due("2027-01-02")).await;
    create(&records, 3, "task", due("2027-01-12")).await;
    create(&records, 4, "task", due("2027-01-01")).await;
    put(&records, 4, &tracker, done).await;

    let late = pulse(&records).await.late;
    let names: Vec<_> = late.iter().map(|late| late.ticket.name.as_str()).collect();
    assert_eq!(names, ["PAY-2", "PAY-1"]);
    assert_eq!(pulse(&records).await.late_count, 2);
    assert_eq!(pulse(&records).await.sprints, []);

    let sprint = records.read_board(AT()).await.unwrap().sprints.remove(0);
    let into = json!([{"name": "sprint", "value": sprint.id}]);
    for ticket in [2, 4] {
        let into = from_value(into.clone()).unwrap();
        (records.arrange_ticket(AT(), id(ticket), into, None).await).unwrap();
    }
    let details = json!({"goal": "Pay", "days": {"first": "2027-01-04", "last": "2027-01-15"}});
    let details = from_value(details).unwrap();
    let start = records.start_sprint(AT(), sprint.id, sprint.revision, details);
    start.await.unwrap();

    let sprints = pulse(&records).await.sprints;
    assert_eq!(sprints.len(), 1);
    assert_eq!((sprints[0].sprint_number, sprints[0].tickets), (1, 2));
    assert_eq!(sprints[0].finished.len(), 1);
    assert!(sprints[0].finished[0].at.is_some());
    assert_eq!(sprints[0].under_way, []);

    let doing = (tracker.columns.iter()).position(|column| column.meaning == ColumnMeaning::Doing);
    put(&records, 2, &tracker, doing.unwrap()).await;

    let sprints = pulse(&records).await.sprints;
    let names: Vec<_> = (sprints[0].under_way.iter())
        .map(|ticket| ticket.name.as_str())
        .collect();
    assert_eq!(names, ["PAY-2"]);

    let first = Some(TicketSpot {
        before_id: Some(id(2)),
    });
    let into = json!([
        {"name": "sprint", "value": sprint.id},
        {"name": "column", "value": tracker.columns[doing.unwrap()].id}
    ]);
    let into = from_value(into).unwrap();
    (records.arrange_ticket(AT(), id(3), into, first).await).unwrap();

    let sprints = pulse(&records).await.sprints;
    let names: Vec<_> = (sprints[0].under_way.iter())
        .map(|ticket| ticket.name.as_str())
        .collect();
    assert_eq!(names, ["PAY-3", "PAY-2"], "in the order of the board");
}

#[tokio::test]
async fn should_say_where_something_was_done_but_for_a_project_that_is_gone() {
    let (_folder, records, _tracker) = records().await;
    create(&records, 1, "task", json!([])).await;
    let gone = id(0xb2);
    let details =
        from_value(json!({"name": "Old", "description": "", "instructions": ""})).unwrap();
    let project = records.create_project(id(WORKSPACE), gone, details, Colour::Blue, None);
    let project = project.await.unwrap();

    let places = pulse(&records).await.places;
    let ids: Vec<_> = places.iter().map(|place| place.project_id).collect();
    assert!(ids.contains(&Some(id(PROJECT))) && ids.contains(&Some(gone)));
    assert_eq!(ids[0], Some(id(PROJECT)));
    assert!(places[0].changes > places.last().unwrap().changes);

    let deletion = records.delete_project(id(WORKSPACE), gone, project.revision);
    deletion.await.unwrap();

    let places = pulse(&records).await.places;
    assert!(places.iter().all(|place| place.project_id != Some(gone)));
}

#[tokio::test]
async fn should_not_count_what_was_taken_back_nor_know_another_workspace() {
    let (_folder, person, _) = records().await;
    let app = person.for_app(AppName::parse("Claude Code").unwrap());
    create(&app, 1, "task", json!([])).await;
    assert_eq!(pulse(&person).await.days[1].changes.apps, 1);

    let last = person.list_activity(id(WORKSPACE), None, 1).await.unwrap();
    (person.undo_change(id(WORKSPACE), last[0].id).await).unwrap();
    assert_eq!(pulse(&person).await.days[1].changes.apps, 0);

    let day = Day::parse("2027-01-11").unwrap();
    assert_eq!(
        person.read_pulse(id(PROJECT), vec![], day).await,
        Err(RecordError::WorkspaceNotFound)
    );
}

#[tokio::test]
async fn should_list_what_was_done_during_a_day_from_its_first_moment_until_the_next_one_begins() {
    let (_folder, records, _tracker) = records().await;
    create(&records, 1, "task", json!([])).await;
    create(&records, 2, "task", json!([])).await;
    let all = records.list_activity(id(WORKSPACE), None, 9).await.unwrap();
    let [second, first] = &all[..] else {
        panic!("two tickets were created");
    };
    let during = async |from, until| {
        let done = records.list_activity_during(id(WORKSPACE), from..until, 9);
        done.await.unwrap()
    };

    assert_eq!(during(first.at, second.at).await, all[1..]);
    let later = second.at + Duration::days(1);
    assert_eq!(during(first.at, later).await, all);
    assert_eq!(during(later, later + Duration::days(1)).await, []);
    let elsewhere = records
        .list_activity_during(id(0xa2), first.at..later, 9)
        .await;
    assert_eq!(elsewhere, Err(RecordError::WorkspaceNotFound));
}
