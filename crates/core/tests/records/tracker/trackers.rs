//! The trackers of a project, kept in a real folder.

use serde_json::{Value, from_value, json, to_value};
use strander_core::foundation::values::Line;
use strander_core::records::{
    Board, Colour, MOST_TRACKERS, RecordError, Records, Sprint, SprintState, Ticket,
    TicketProperty, TicketSpot, Tracker, TrackerAt, TrackerKey,
};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const TRACKER: usize = 0xc1;

fn at(tracker: usize) -> TrackerAt {
    TrackerAt {
        workspace_id: id(WORKSPACE),
        project_id: id(PROJECT),
        id: id(tracker),
    }
}

fn key(text: &str) -> TrackerKey {
    TrackerKey::parse(text).unwrap()
}

fn line<const MAX: usize>(text: &str) -> Line<MAX> {
    Line::parse(text).unwrap()
}

const LAST: TicketSpot = TicketSpot { before_id: None };

fn before(ticket: usize) -> TicketSpot {
    TicketSpot {
        before_id: Some(id(ticket)),
    }
}

fn choices(choices: Value) -> Vec<TicketProperty> {
    from_value(choices).unwrap()
}

/// A project with one tracker, which uses sprints when it is said so.
async fn records(uses_sprints: bool) -> (tempfile::TempDir, Records, Tracker) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    (records
        .create_workspace(id(WORKSPACE), line("Acme"), None)
        .await)
        .unwrap();
    let details =
        from_value(json!({"name": "Checkout", "description": "", "instructions": ""})).unwrap();
    let project = records.create_project(id(WORKSPACE), id(PROJECT), details, Colour::Blue, None);
    project.await.unwrap();
    let details = from_value(json!({"name": "Work", "usesSprints": uses_sprints})).unwrap();
    let tracker = records.create_tracker(at(TRACKER), key("PAY"), details);
    let tracker = tracker.await.unwrap();
    (folder, records, tracker)
}

async fn create(records: &Records, new: usize, kind: &str, more: Value) -> Ticket {
    try_create(records, new, kind, None, more).await.unwrap()
}

async fn try_create(
    records: &Records,
    new: usize,
    kind: &str,
    part_of: Option<usize>,
    more: Value,
) -> Result<Ticket, RecordError> {
    let start = json!({"kind": kind, "title": format!("Ticket {new}"), "partOf": part_of.map(id)});
    let start = from_value(start).unwrap();
    let ticket = records.create_ticket(at(TRACKER), id(new), start, choices(more), LAST);
    ticket.await
}

async fn arrange(records: &Records, ticket: usize, more: Value) -> Result<Ticket, RecordError> {
    let ticket = records.arrange_ticket(at(TRACKER), id(ticket), choices(more), None);
    ticket.await
}

async fn board(records: &Records) -> Board {
    records.read_board(at(TRACKER)).await.unwrap()
}

fn order(board: &Board) -> Vec<u32> {
    let numbers = board.tickets.iter().map(|ticket| ticket.ticket_number);
    numbers.collect()
}

#[tokio::test]
async fn should_create_a_tracker_with_its_columns_and_keep_it_for_the_next_launch() {
    let (folder, records, tracker) = records(true).await;
    let names = |tracker: &Tracker| {
        let columns = to_value(&tracker.columns).unwrap();
        let columns = columns.as_array().unwrap().iter();
        columns
            .map(|column| format!("{}: {}", column["name"], column["meaning"]).replace('"', ""))
            .collect::<Vec<_>>()
    };
    assert_eq!(
        names(&tracker),
        [
            "To do: to-do",
            "Doing: doing",
            "In review: doing",
            "Done: done"
        ]
    );
    let details = from_value(json!({"name": "Again", "usesSprints": false})).unwrap();
    let again = records.create_tracker(at(TRACKER), key("NEW"), details);
    assert_eq!(again.await, Ok(tracker.clone()), "the same id is the same");
    let details = || from_value(json!({"name": "Bugs", "usesSprints": false})).unwrap();
    assert_eq!(
        (records.create_tracker(at(0xc2), key("PAY"), details())).await,
        Err(RecordError::TrackerKeyTaken)
    );
    let simple = records.create_tracker(at(0xc2), key("BUG"), details());
    let simple = simple.await.unwrap();
    assert_eq!(names(&simple).len(), 3);

    let review = tracker.columns[2].id;
    let renamed = records.rename_column(at(TRACKER), review, line("Checking"));
    assert_eq!(names(&renamed.await.unwrap())[2], "Checking: doing");
    assert_eq!(
        (records.rename_column(at(0xc2), review, line("Checking"))).await,
        Err(RecordError::ColumnNotFound),
        "it is a column of another tracker"
    );

    let records = Records::new(folder.path());
    let all = (records.list_trackers(id(WORKSPACE), id(PROJECT)).await).unwrap();
    assert_eq!(all.len(), 2);
    assert_eq!(names(&all[0].tracker)[2], "Checking: doing");
    let opened = board(&records).await;
    assert_eq!((opened.sprints.len(), opened.tickets.len()), (1, 0));
}

#[tokio::test]
async fn should_keep_the_trackers_of_a_project_from_every_other() {
    let (_folder, records, _) = records(false).await;
    create(&records, 1, "task", json!([])).await;
    let (other_workspace, other_project) = (id(0xa2), id(0xb2));
    (records
        .create_workspace(other_workspace, line("Mine"), None)
        .await)
        .unwrap();
    for (workspace, project) in [(id(WORKSPACE), other_project), (other_workspace, id(0xb3))] {
        let details =
            from_value(json!({"name": "Other", "description": "", "instructions": ""})).unwrap();
        (records
            .create_project(workspace, project, details, Colour::Blue, None)
            .await)
            .unwrap();
        let elsewhere = TrackerAt {
            workspace_id: workspace,
            project_id: project,
            id: id(TRACKER),
        };

        assert_eq!(records.list_trackers(workspace, project).await, Ok(vec![]));
        assert_eq!(
            records.read_board(elsewhere).await,
            Err(RecordError::TrackerNotFound)
        );
        assert_eq!(
            records.delete_ticket(elsewhere, id(1), 1).await,
            Err(RecordError::TrackerNotFound)
        );
        let details = from_value(json!({"name": "Work", "usesSprints": false})).unwrap();
        assert_eq!(
            (records.create_tracker(elsewhere, key("NEW"), details)).await,
            Err(RecordError::TrackerNotFound)
        );
    }
    let of_other_project = TrackerAt {
        workspace_id: other_workspace,
        ..at(TRACKER)
    };
    assert_eq!(
        records.read_board(of_other_project).await,
        Err(RecordError::ProjectNotFound)
    );
}

#[tokio::test]
async fn should_refuse_more_trackers_than_a_project_has() {
    let (_folder, records, _) = records(false).await;
    for new in 0..MOST_TRACKERS {
        let details = from_value(json!({"name": "More", "usesSprints": false})).unwrap();
        let key = key(&format!("K{new}"));
        let created = records.create_tracker(at(0x100 + new), key, details).await;
        assert_eq!(created.is_ok(), new < MOST_TRACKERS - 1, "{new}");
        if new == MOST_TRACKERS - 1 {
            assert_eq!(created, Err(RecordError::TooManyTrackers));
        }
    }
}

#[tokio::test]
async fn should_name_tickets_by_a_number_that_is_never_given_again() {
    let (_folder, records, _) = records(false).await;
    for new in 1..=3 {
        let ticket = create(&records, new, "task", json!([])).await;
        assert_eq!(ticket.summary.ticket_number as usize, new);
    }
    (records.delete_ticket(at(TRACKER), id(3), 1).await).unwrap();

    let next = create(&records, 4, "bug", json!([])).await;

    assert_eq!(next.summary.ticket_number, 4);
    let again = create(&records, 4, "story", json!([])).await;
    assert_eq!(again, next, "the same id is the same ticket");
}

#[tokio::test]
async fn should_put_a_ticket_before_another_and_change_no_other_one() {
    let (_folder, records, _) = records(false).await;
    for new in 1..=4 {
        create(&records, new, "task", json!([])).await;
    }
    let put = |ticket, spot| records.arrange_ticket(at(TRACKER), id(ticket), vec![], Some(spot));
    let was = board(&records).await;

    put(4, before(2)).await.unwrap();
    let is = board(&records).await;
    assert_eq!(order(&is), [1, 4, 2, 3]);
    for ticket in &was.tickets {
        let after = is.tickets.iter().find(|one| one.id == ticket.id).unwrap();
        assert_eq!(after == ticket, ticket.ticket_number != 4);
        assert_eq!(after.revision, 1);
    }
    put(1, LAST).await.unwrap();
    assert_eq!(order(&board(&records).await), [4, 2, 3, 1]);
    put(3, before(4)).await.unwrap();
    assert_eq!(order(&board(&records).await), [3, 4, 2, 1]);
    for stays in [before(3), before(4)] {
        put(3, stays).await.unwrap();
        assert_eq!(order(&board(&records).await), [3, 4, 2, 1]);
    }
    put(3, before(99)).await.unwrap();
    assert_eq!(order(&board(&records).await), [4, 2, 1, 3], "it is gone");
}

#[tokio::test]
async fn should_make_choices_without_a_revision_and_write_a_text_on_one() {
    let (_folder, records, tracker) = records(false).await;
    create(&records, 1, "task", json!([])).await;
    let write = |revision, title: &str, description: &str| {
        let text = from_value(json!({"title": title, "description": description})).unwrap();
        records.change_ticket(at(TRACKER), id(1), revision, text)
    };
    let written = write(1, "Pay twice", "It *happens*.").await.unwrap();
    assert_eq!(written.summary.revision, 2);

    let doing = tracker.columns[1].id;
    let chosen = json!([
        {"name": "kind", "value": "bug"},
        {"name": "column", "value": doing},
        {"name": "priority", "value": "urgent"},
        {"name": "labels", "value": ["web", "payments"]},
        {"name": "points", "value": 5},
        {"name": "due", "value": "2027-01-11"}
    ]);
    let ticket = to_value(arrange(&records, 1, chosen).await.unwrap()).unwrap();

    let summary = &ticket["summary"];
    assert_eq!(summary["revision"], 2, "what is written was not changed");
    assert_eq!(summary["title"], "Pay twice");
    assert_eq!(ticket["description"], "It *happens*.");
    assert_eq!(summary["kind"], "bug");
    assert_eq!(summary["columnId"], json!(doing));
    assert_eq!(summary["priority"], "urgent");
    assert_eq!(summary["labels"], json!(["web", "payments"]));
    assert_eq!(
        (&summary["points"], &summary["due"]),
        (&json!(5), &json!("2027-01-11"))
    );
    let none = json!([{"name": "points", "value": null}, {"name": "due", "value": null}]);
    let ticket = arrange(&records, 1, none).await.unwrap();
    assert_eq!((ticket.summary.points, ticket.summary.due), (None, None));
    assert!(write(2, "Pay once", "").await.is_ok());
    assert_eq!(write(2, "Late", "").await, Err(RecordError::TicketChanged));
}

#[tokio::test]
async fn should_refuse_what_does_not_fit_the_kind_of_a_ticket() {
    let (_folder, records, _) = records(true).await;
    create(&records, 1, "epic", json!([])).await;
    create(
        &records,
        2,
        "story",
        json!([{"name": "epic", "value": id(1)}]),
    )
    .await;
    let part = try_create(&records, 3, "subtask", Some(2), json!([])).await;
    assert_eq!(part.unwrap().summary.parent_id, Some(id(2)));
    let sprint = board(&records).await.sprints[0].id;

    for (kind, part_of) in [
        ("subtask", None),
        ("subtask", Some(1)),
        ("subtask", Some(3)),
        ("task", Some(2)),
        ("epic", Some(1)),
    ] {
        let refused = try_create(&records, 9, kind, part_of, json!([])).await;
        assert_eq!(refused, Err(RecordError::TicketDoesNotFit), "{kind}");
    }
    for (ticket, name, value) in [
        (1, "kind", json!("task")),
        (2, "kind", json!("epic")),
        (2, "kind", json!("subtask")),
        (3, "kind", json!("task")),
        (1, "sprint", json!(sprint)),
        (3, "sprint", json!(sprint)),
        (1, "epic", json!(null)),
        (3, "epic", json!(id(1))),
        (2, "epic", json!(id(2))),
    ] {
        let refused = arrange(&records, ticket, json!([{"name": name, "value": value}])).await;
        assert_eq!(
            refused,
            Err(RecordError::TicketDoesNotFit),
            "{ticket} {name}"
        );
    }
    let nowhere = json!([{"name": "column", "value": id(99)}]);
    assert_eq!(
        arrange(&records, 2, nowhere).await,
        Err(RecordError::ColumnNotFound)
    );
    let last = create(&records, 4, "task", json!([])).await;
    assert_eq!(last.summary.ticket_number, 4, "a refusal takes no number");
}

#[tokio::test]
async fn should_count_what_is_open_without_epics_and_subtasks() {
    let (_folder, records, tracker) = records(false).await;
    let done = json!([{"name": "column", "value": tracker.columns[2].id}]);
    create(&records, 1, "epic", json!([])).await;
    create(&records, 2, "story", json!([])).await;
    (try_create(&records, 3, "subtask", Some(2), json!([])).await).unwrap();
    create(&records, 4, "bug", done).await;

    let all = records.list_trackers(id(WORKSPACE), id(PROJECT)).await;

    let summary = &all.unwrap()[0];
    let progress = summary.progress;
    assert_eq!(summary.open, 1);
    assert_eq!(
        (progress.tickets, progress.under_way, progress.done),
        (2, 0, 1)
    );
}

async fn start(records: &Records, sprint: &Sprint) -> Result<Sprint, RecordError> {
    let details = json!({"goal": "Pay", "days": {"first": "2027-01-04", "last": "2027-01-17"}});
    let (id, details) = (sprint.id, from_value(details).unwrap());
    let started = records.start_sprint(at(TRACKER), id, sprint.revision, details);
    started.await
}

#[tokio::test]
async fn should_finish_a_sprint_with_what_was_done_and_move_the_rest() {
    let (_folder, records, tracker) = records(true).await;
    let first = board(&records).await.sprints[0].clone();
    let details = || from_value(json!({"goal": "", "days": null})).unwrap();
    let second = records.create_sprint(at(TRACKER), id(0xd2), details());
    let second = second.await.unwrap();
    assert_eq!(second.sprint_number, 2);
    let done = tracker.columns[3].id;
    for (new, points, is_done) in [
        (1, json!(5), true),
        (2, json!(3), false),
        (3, json!(null), false),
    ] {
        let mut more = vec![
            json!({"name": "sprint", "value": first.id}),
            json!({"name": "points", "value": points}),
        ];
        if is_done {
            more.push(json!({"name": "column", "value": done}));
        }
        create(&records, new, "task", json!(more)).await;
    }
    assert_eq!(
        records.finish_sprint(at(TRACKER), first.id, None).await,
        Err(RecordError::SprintNotRunning)
    );
    let running = start(&records, &first).await.unwrap();
    assert_eq!(running.state, SprintState::Running);
    let listed = records.list_trackers(id(WORKSPACE), id(PROJECT)).await;
    let listed = listed.unwrap();
    assert_eq!(listed[0].running.as_ref(), Some(&running));
    assert_eq!(
        (listed[0].progress.tickets, listed[0].progress.done),
        (3, 1)
    );
    assert_eq!(
        start(&records, &second).await,
        Err(RecordError::SprintRunning)
    );
    assert_eq!(
        start(&records, &running).await,
        Err(RecordError::SprintStarted)
    );
    assert_eq!(
        records.delete_sprint(at(TRACKER), first.id, 2).await,
        Err(RecordError::SprintStarted)
    );
    assert_eq!(
        (records.finish_sprint(at(TRACKER), first.id, Some(first.id))).await,
        Err(RecordError::SprintStarted)
    );

    let finished = records.finish_sprint(at(TRACKER), first.id, Some(second.id));
    let finished = finished.await.unwrap();

    assert_eq!(finished.state, SprintState::Finished);
    let listed = records.list_trackers(id(WORKSPACE), id(PROJECT)).await;
    assert_eq!(listed.unwrap()[0].running, None);
    assert_eq!(
        to_value(finished.result).unwrap(),
        json!({"tickets": 3, "ticketsDone": 1, "points": 8, "pointsDone": 5})
    );
    let sprints = |board: &Board| {
        let sprints = board.tickets.iter().map(|ticket| ticket.sprint_id);
        sprints.collect::<Vec<_>>()
    };
    let is = board(&records).await;
    assert_eq!(
        sprints(&is),
        [Some(first.id), Some(second.id), Some(second.id)]
    );
    let into_finished = json!([{"name": "sprint", "value": first.id}]);
    assert_eq!(
        arrange(&records, 2, into_finished).await,
        Err(RecordError::SprintFinished)
    );

    (records.delete_sprint(at(TRACKER), second.id, 1).await).unwrap();
    let is = board(&records).await;
    assert_eq!(sprints(&is), [Some(first.id), None, None]);
    assert_eq!(is.sprints.len(), 1);
}

#[tokio::test]
async fn should_lose_nothing_when_sprints_are_turned_off_and_on() {
    let (_folder, records, _) = records(true).await;
    let sprint = board(&records).await.sprints[0].id;
    let more = json!([{"name": "sprint", "value": sprint}, {"name": "points", "value": 3}]);
    create(&records, 1, "task", more).await;
    let was = board(&records).await;
    let turn = |revision, on| {
        let details = from_value(json!({"name": "Work", "usesSprints": on})).unwrap();
        records.change_tracker(at(TRACKER), revision, details)
    };

    turn(1, false).await.unwrap();
    turn(2, true).await.unwrap();

    let is = board(&records).await;
    assert_eq!((&is.sprints, &is.tickets), (&was.sprints, &was.tickets));
    assert_eq!(turn(2, false).await, Err(RecordError::TrackerChanged));

    let sprint = start(&records, &is.sprints[0]).await.unwrap();
    create(&records, 2, "task", json!([])).await;
    let running = async || {
        let all = records.list_trackers(id(WORKSPACE), id(PROJECT)).await;
        let one = all.unwrap().remove(0);
        (one.running, one.open, one.progress.tickets)
    };
    assert_eq!(running().await, (Some(sprint.clone()), 2, 1));
    turn(3, false).await.unwrap();
    assert_eq!(running().await, (None, 2, 2), "nobody sees the sprint now");
    turn(4, true).await.unwrap();
    assert_eq!(running().await, (Some(sprint), 2, 1));
}

#[tokio::test]
async fn should_keep_criteria_and_comments_one_by_one() {
    let (_folder, records, _) = records(false).await;
    create(&records, 1, "story", json!([])).await;
    let here = at(TRACKER);
    for (new, text) in [(11, "One request"), (12, "Under 120 ms")] {
        (records
            .add_criterion(here, id(1), id(new), line(text))
            .await)
            .unwrap();
    }
    let done = records.change_criterion(here, id(1), id(11), line("One call"), true);
    let ticket = done.await.unwrap();
    assert_eq!(
        to_value(&ticket.criteria).unwrap(),
        json!([{"id": id(11), "text": "One call", "isDone": true},
               {"id": id(12), "text": "Under 120 ms", "isDone": false}])
    );
    let counts = (ticket.summary.criteria_done, ticket.summary.criteria_count);
    assert_eq!(counts, (1, 2));
    let ticket = (records.delete_criterion(here, id(1), id(11)).await).unwrap();
    assert_eq!(ticket.criteria.len(), 1);
    assert_eq!(
        records.delete_criterion(here, id(1), id(11)).await,
        Err(RecordError::CriterionNotFound)
    );

    let text = |text: &str| from_value(json!(text)).unwrap();
    let ticket = records.add_comment(here, id(1), id(21), text("96 ms.\n\nWas 310."));
    let first = ticket.await.unwrap().comments[0].clone();
    let ticket = records.add_comment(here, id(1), id(22), text("Good"));
    let ticket = ticket.await.unwrap();
    assert_eq!(ticket.summary.comment_count, 2);
    assert_eq!(ticket.comments[1].author_id, first.author_id);
    let changed = records.change_comment(here, id(1), id(21), 1, text("97 ms"));
    assert_eq!(changed.await.unwrap().comments[0].revision, 2);
    assert_eq!(
        records.delete_comment(here, id(1), id(21), 1).await,
        Err(RecordError::CommentChanged)
    );
    let ticket = (records.delete_comment(here, id(1), id(21), 2).await).unwrap();
    assert_eq!(ticket.comments.len(), 1);
    assert_eq!(ticket.summary.revision, 1);
}

#[tokio::test]
async fn should_link_a_ticket_to_an_item_until_one_of_them_goes() {
    let (_folder, records, _) = records(false).await;
    let here = at(TRACKER);
    for new in [1, 2] {
        create(&records, new, "task", json!([])).await;
    }
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    for (place, item, kind) in [
        (project, 31, "document"),
        (project, 32, "document"),
        (None, 33, "document"),
    ] {
        let mut content = json!({"kind": kind, "text": ""});
        if kind == "document" {
            content["screens"] = "headings".into();
        }
        let details = json!({"title": "Raft", "content": content});
        let details = from_value(details).unwrap();
        (records
            .create_item(workspace, place, id(item), None, details)
            .await)
            .unwrap();
    }
    for (ticket, item) in [(1, 31), (1, 32), (2, 31), (1, 31)] {
        (records.link_ticket(here, id(ticket), id(item), true).await).unwrap();
    }
    assert_eq!(
        records.link_ticket(here, id(1), id(33), true).await,
        Err(RecordError::ItemNotFound),
        "it is in no project"
    );

    let linked = records.list_linked_tickets(workspace, id(PROJECT), id(31));
    let linked = linked.await.unwrap();
    let names: Vec<_> = (linked.iter())
        .map(|one| format!("{}-{}", one.tracker_key.as_str(), one.ticket.ticket_number))
        .collect();
    assert_eq!(names, ["PAY-1", "PAY-2"]);
    assert_eq!(linked[0].column.name.as_str(), "To do");

    (records.link_ticket(here, id(1), id(32), false).await).unwrap();
    (records.delete_item(workspace, project, id(31), 1).await).unwrap();
    let ticket = records.read_ticket(here, id(1)).await.unwrap();
    assert_eq!(ticket.linked, []);
    (records.link_ticket(here, id(1), id(32), true).await).unwrap();
    (records.delete_ticket(here, id(1), 1).await).unwrap();
    let linked = records.list_linked_tickets(workspace, id(PROJECT), id(32));
    assert_eq!(linked.await, Ok(vec![]));
}

#[tokio::test]
async fn should_delete_the_subtasks_with_a_ticket_and_leave_the_tickets_of_an_epic() {
    let (_folder, records, _) = records(false).await;
    create(&records, 1, "epic", json!([])).await;
    create(
        &records,
        2,
        "story",
        json!([{"name": "epic", "value": id(1)}]),
    )
    .await;
    (try_create(&records, 3, "subtask", Some(2), json!([])).await).unwrap();
    let here = at(TRACKER);

    (records.delete_ticket(here, id(1), 1).await).unwrap();
    let left = board(&records).await.tickets;
    assert_eq!(left.len(), 2);
    assert_eq!(left[0].parent_id, None);
    assert_eq!(left[1].parent_id, Some(id(2)));

    (records.delete_ticket(here, id(2), 1).await).unwrap();
    assert_eq!(board(&records).await.tickets, []);
}

#[tokio::test]
async fn should_delete_a_tracker_with_all_that_is_in_it() {
    let (_folder, records, _) = records(true).await;
    let here = at(TRACKER);
    let fill = async || {
        let sprint = board(&records).await.sprints[0].id;
        create(&records, 1, "epic", json!([])).await;
        let more = json!([{"name": "epic", "value": id(1)}, {"name": "sprint", "value": sprint}]);
        create(&records, 2, "story", more).await;
        (try_create(&records, 3, "subtask", Some(2), json!([])).await).unwrap();
        (records
            .add_criterion(here, id(2), id(11), line("One"))
            .await)
            .unwrap();
        let text = from_value(json!("Said")).unwrap();
        (records.add_comment(here, id(2), id(21), text).await).unwrap();
    };
    fill().await;
    assert_eq!(
        records.delete_tracker(here, 2).await,
        Err(RecordError::TrackerChanged)
    );
    (records.delete_tracker(here, 1).await).unwrap();
    assert_eq!(
        records.list_trackers(id(WORKSPACE), id(PROJECT)).await,
        Ok(vec![])
    );

    let details = from_value(json!({"name": "Work", "usesSprints": true})).unwrap();
    (records.create_tracker(here, key("PAY"), details).await).unwrap();
    fill().await;
    (records.delete_project(id(WORKSPACE), id(PROJECT), 1).await).unwrap();
    assert_eq!(records.list_projects(id(WORKSPACE)).await, Ok(vec![]));
}

#[tokio::test]
async fn should_refuse_a_comment_that_says_nothing_and_a_choice_that_is_none() {
    use strander_core::records::CommentText;
    assert!(from_value::<CommentText>(json!(" \n ")).is_err());
    for other in [
        json!({"name": "revision", "value": 1}),
        json!({"name": "points", "value": 101}),
        json!({"name": "points", "value": 1.5}),
        json!({"name": "labels", "value": [""]}),
        json!({"name": "priority", "value": "highest"}),
        json!({"name": "priority", "value": "high", "more": 1}),
    ] {
        assert!(
            from_value::<TicketProperty>(other.clone()).is_err(),
            "{other}"
        );
    }
}
