//! What was done is told to the person, with who did it, and can be taken back.

use serde_json::{Value, from_value, json, to_value};
use strander_core::records::{
    Activity, AppName, FoundKind, ItemDetails, RecordError, Records, TicketSpot, TrackerAt,
    TrackerKey, Whereabouts,
};
use strander_core::values::{Id, Line};

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const PLAN: usize = 1;

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

fn plan(approach: &str, steps: &[&str]) -> ItemDetails {
    from_value(
        json!({"title": "Under 400 ms", "content": {"kind": "plan", "goal": "Nobody waits",
        "approach": approach, "decisions": [], "steps": steps, "openQuestions": ""}}),
    )
    .unwrap()
}

/// The records of a workspace with one project and a plan in it, for the person and for an app.
async fn records() -> (tempfile::TempDir, Records, Records) {
    let folder = tempfile::tempdir().unwrap();
    let person = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (person.create_workspace(id(WORKSPACE), name).await).unwrap();
    let details = from_value(json!({"name": "Checkout", "description": ""})).unwrap();
    (person
        .create_project(id(WORKSPACE), id(PROJECT), details)
        .await)
        .unwrap();
    let created = person.create_item(
        id(WORKSPACE),
        Some(id(PROJECT)),
        id(PLAN),
        None,
        plan("", &["Measure"]),
    );
    created.await.unwrap();
    let app = person.for_app(AppName::parse("Claude Code").unwrap());
    (folder, person, app)
}

async fn change(records: &Records, revision: u32, details: ItemDetails) {
    let project = Some(id(PROJECT));
    let changed = records.change_item(id(WORKSPACE), project, id(PLAN), revision, details);
    changed.await.unwrap();
}

async fn written(records: &Records) -> (u32, ItemDetails) {
    let project = Some(id(PROJECT));
    let item = records.read_item(id(WORKSPACE), project, id(PLAN)).await;
    let item = item.unwrap();
    (item.revision, item.details)
}

async fn activity(records: &Records) -> Vec<Activity> {
    let project = Some(id(PROJECT));
    let all = records.list_activity(id(WORKSPACE), project, 100).await;
    all.unwrap()
}

/// Who did what, in short, the last first.
fn told(all: &[Activity]) -> Vec<(Option<&str>, Value)> {
    (all.iter())
        .map(|one| {
            (
                one.app.as_ref().map(|app| app.as_str()),
                to_value(&one.did).unwrap(),
            )
        })
        .collect()
}

#[tokio::test]
async fn should_tell_each_change_of_an_app_apart_and_take_back_one_of_them() {
    let (_folder, person, app) = records().await;
    change(&app, 1, plan("Ask once", &["Measure"])).await;
    change(&app, 2, plan("Ask once", &["Measure", "Ship"])).await;

    let all = activity(&person).await;
    let claude = Some("Claude Code");
    assert_eq!(
        told(&all),
        [
            (claude, json!({"do": "change", "parts": ["steps"]})),
            (claude, json!({"do": "change", "parts": ["approach"]})),
            (None, json!({"do": "create"})),
        ]
    );
    let changed = person.read_change(id(WORKSPACE), all[1].id).await.unwrap();
    let states = to_value(changed.unwrap().states).unwrap();
    assert_eq!(states["before"]["content"]["approach"], "");
    assert_eq!(states["after"]["content"]["approach"], "Ask once");

    // The earlier one goes back, and the later one stays.
    (person.undo_change(id(WORKSPACE), all[1].id).await).unwrap();
    assert_eq!(written(&person).await, (4, plan("", &["Measure", "Ship"])));
    let after = activity(&person).await;
    assert_eq!(after.len(), 3, "the undoing is told with what it undid");
    let undoing = after[1].undone_by.expect("it is undone");
    assert_eq!(after[0].undone_by, None);
    let again = person.undo_change(id(WORKSPACE), all[1].id).await;
    assert_eq!(again, Err(RecordError::ChangeUndone));

    // To undo that does it again.
    (person.undo_change(id(WORKSPACE), undoing).await).unwrap();
    assert_eq!(
        written(&person).await.1,
        plan("Ask once", &["Measure", "Ship"])
    );
    assert_eq!(activity(&person).await[1].undone_by, None);
    (person.undo_change(id(WORKSPACE), all[1].id).await).unwrap();
    assert_eq!(written(&person).await.1, plan("", &["Measure", "Ship"]));
}

#[tokio::test]
async fn should_never_take_back_over_what_somebody_wrote_since() {
    let (_folder, person, app) = records().await;
    change(&app, 1, plan("Ask once", &["Measure"])).await;
    change(&person, 2, plan("Ask once, at night", &["Measure"])).await;
    let all = activity(&person).await;
    assert_eq!(
        told(&all)[0],
        (None, json!({"do": "change", "parts": ["approach"]}))
    );

    let undone = person.undo_change(id(WORKSPACE), all[1].id).await;

    assert_eq!(undone, Err(RecordError::ChangedSince));
    assert_eq!(
        written(&person).await,
        (3, plan("Ask once, at night", &["Measure"]))
    );
}

#[tokio::test]
async fn should_take_back_what_an_app_created_while_nobody_else_wrote_in_it() {
    let (_folder, person, app) = records().await;
    let project = Some(id(PROJECT));
    let text = |text: &str| -> ItemDetails {
        from_value(json!({"title": "Notes", "content": {"kind": "document", "text": text}}))
            .unwrap()
    };
    for new in [2, 3] {
        let created = app.create_item(id(WORKSPACE), project, id(new), None, text(""));
        created.await.unwrap();
        let changed = app.change_item(id(WORKSPACE), project, id(new), 1, text("One"));
        changed.await.unwrap();
    }
    let changed = person.change_item(id(WORKSPACE), project, id(3), 2, text("Two"));
    changed.await.unwrap();
    let creations: Vec<_> = (activity(&person).await.into_iter())
        .filter(|one| one.app.is_some() && to_value(&one.did).unwrap()["do"] == "create")
        .map(|one| one.id)
        .collect();

    let undone = person.undo_change(id(WORKSPACE), creations[0]).await;
    assert_eq!(undone, Err(RecordError::ChangedSince));
    (person.undo_change(id(WORKSPACE), creations[1]).await).unwrap();

    let gone = person.read_item(id(WORKSPACE), project, id(2)).await;
    assert_eq!(gone, Err(RecordError::ItemNotFound));
    let left = person.read_item(id(WORKSPACE), project, id(3)).await;
    assert_eq!(left.unwrap().details, text("Two"));
    let again = person.undo_change(id(WORKSPACE), creations[1]).await;
    assert_eq!(again, Err(RecordError::ChangeUndone));
}

async fn tracker(records: &Records) -> TrackerAt {
    let at = TrackerAt {
        workspace_id: id(WORKSPACE),
        project_id: id(PROJECT),
        id: id(0xc1),
    };
    let details = from_value(json!({"name": "Checkout", "usesSprints": false})).unwrap();
    let tracker = records.create_tracker(at, TrackerKey::parse("CHK").unwrap(), details);
    tracker.await.unwrap();
    for new in [11, 12] {
        create_ticket(records, at, new).await;
    }
    at
}

async fn create_ticket(records: &Records, at: TrackerAt, new: usize) {
    let start = json!({"kind": "story", "title": "Price at once", "partOf": null});
    let last = TicketSpot { before_id: None };
    let created = records.create_ticket(at, id(new), from_value(start).unwrap(), vec![], last);
    created.await.unwrap();
}

#[tokio::test]
async fn should_take_back_each_thing_that_an_app_did_to_a_ticket() {
    let (_folder, person, app) = records().await;
    let at = tracker(&person).await;
    let doing = person.read_board(at).await.unwrap().tracker.columns[1].id;
    let before = person.read_ticket(at, id(12)).await.unwrap();

    let first = Some(TicketSpot {
        before_id: Some(id(11)),
    });
    let into = vec![from_value(json!({"name": "column", "value": doing})).unwrap()];
    (app.arrange_ticket(at, id(12), into, first).await).unwrap();
    (app.arrange_ticket(at, id(11), vec![], None).await).unwrap();
    let text = from_value(json!({"title": "Price at once", "description": "In one call"})).unwrap();
    (app.change_ticket(at, id(12), 1, text).await).unwrap();
    let line = || Line::parse("One request").unwrap();
    (app.add_criterion(at, id(12), id(21), line()).await).unwrap();
    (app.change_criterion(at, id(12), id(21), line(), true).await).unwrap();
    let said = from_value(json!("96 ms")).unwrap();
    let ticket = app.add_comment(at, id(12), id(31), said).await.unwrap();
    assert_eq!(
        ticket.comments[0].author_app,
        AppName::parse("Claude Code").ok()
    );
    (app.link_ticket(at, id(12), id(PLAN), true).await).unwrap();

    let done = activity(&person).await;
    let done: Vec<_> = done.iter().filter(|one| one.app.is_some()).collect();
    let what: Vec<_> = (done.iter())
        .map(|one| to_value(&one.did).unwrap())
        .collect();
    assert_eq!(
        what,
        [
            json!({"do": "link"}),
            json!({"do": "comment"}),
            json!({"do": "change-criterion", "text": "One request", "isDone": true}),
            json!({"do": "add-criterion"}),
            json!({"do": "change", "parts": ["description"]}),
            json!({"do": "move-to", "column": "Doing"}),
        ]
    );
    let place = to_value(&done[5].place).unwrap();
    assert_eq!(
        (&place["in"], &place["name"]),
        (&json!("ticket"), &json!("CHK-2"))
    );

    let too_soon = person.undo_change(id(WORKSPACE), done[3].id).await;
    assert_eq!(
        too_soon,
        Err(RecordError::ChangedSince),
        "it is ticked by now"
    );
    for one in done {
        let undone = person.undo_change(id(WORKSPACE), one.id).await;
        assert_eq!(undone, Ok(()), "{:?}", one.did);
    }

    let after = person.read_ticket(at, id(12)).await.unwrap();
    let mut said = to_value(&after).unwrap();
    for name in ["revision", "updatedAt", "place"] {
        said["summary"][name] = to_value(&before).unwrap()["summary"][name].clone();
    }
    assert_eq!(said, to_value(&before).unwrap());
    let order: Vec<_> = person.read_board(at).await.unwrap().tickets;
    let order: Vec<_> = order.into_iter().map(|ticket| ticket.id).collect();
    assert_eq!(order, [id(11), id(12)]);
}

#[tokio::test]
async fn should_leave_a_ticket_of_an_app_with_something_of_the_person_in_it() {
    let (_folder, person, app) = records().await;
    let at = tracker(&person).await;
    for new in [13, 14] {
        create_ticket(&app, at, new).await;
    }
    let said = from_value(json!("Why?")).unwrap();
    (person.add_comment(at, id(14), id(31), said).await).unwrap();
    let all = activity(&person).await;
    let of = |ticket: usize| {
        let place = |one: &Activity| to_value(&one.place).unwrap()["id"] == json!(id(ticket));
        all.iter().find(|one| place(one)).unwrap().id
    };

    let undone = person.undo_change(id(WORKSPACE), of(14)).await;
    assert_eq!(undone, Err(RecordError::ChangedSince));
    (person.undo_change(id(WORKSPACE), of(13)).await).unwrap();

    assert!(person.read_ticket(at, id(14)).await.is_ok());
    let gone = person.read_ticket(at, id(13)).await;
    assert_eq!(gone, Err(RecordError::TicketNotFound));
}

#[tokio::test]
async fn should_keep_the_activity_of_a_workspace_to_itself() {
    let (_folder, person, app) = records().await;
    change(&app, 1, plan("Ask once", &[])).await;
    let name = Line::parse("Private").unwrap();
    (person.create_workspace(id(0xa2), name).await).unwrap();
    let one = activity(&person).await[0].id;

    let other = person.list_activity(id(0xa2), None, 100).await;
    assert_eq!(other, Ok(vec![]));
    let elsewhere = person.list_activity(id(0xa2), Some(id(PROJECT)), 100).await;
    assert_eq!(elsewhere, Err(RecordError::ProjectNotFound));
    let undone = person.undo_change(id(0xa2), one).await;
    assert_eq!(undone, Err(RecordError::ChangeNotFound));
    let read = person.read_change(id(0xa2), one).await;
    assert_eq!(read, Err(RecordError::ChangeNotFound));
}

#[tokio::test]
async fn should_find_records_by_their_words_and_their_ids() {
    let (_folder, person, _) = records().await;
    let at = tracker(&person).await;
    change(
        &person,
        1,
        plan("Die Übertragung bleibt offen", &["Price it"]),
    )
    .await;
    let find = async |text: &str| {
        let found = person.search(Line::parse(text).unwrap(), 10).await.unwrap();
        found
            .into_iter()
            .map(|one| (one.title, one.excerpt))
            .collect::<Vec<_>>()
    };

    let excerpt = Some("Die Übertragung bleibt offen".to_owned());
    assert_eq!(
        find("übertragung 400").await,
        [("Under 400 ms".to_owned(), excerpt)]
    );
    assert_eq!(find("chk-2").await, [("Price at once".to_owned(), None)]);
    let price = find("price").await;
    assert_eq!(price.len(), 3);
    assert_eq!(price[2].0, "Under 400 ms", "the names come first");
    assert_eq!(find("openQuestions").await, []);
    let all = person.search(Line::parse("price").unwrap(), 2).await;
    assert_eq!(all.unwrap().len(), 2);
    let projects = person.search(Line::parse("checkout").unwrap(), 9).await;
    assert_eq!(projects.unwrap()[0].kind, FoundKind::Project);

    let ticket = Whereabouts::Ticket { at, id: id(12) };
    assert_eq!(person.whereabouts(id(12)).await, Ok(Some(ticket)));
    let key = TrackerKey::parse("CHK").unwrap();
    assert_eq!(person.tickets_named(key, 2).await, Ok(vec![ticket]));
    assert_eq!(person.whereabouts(id(99)).await, Ok(None));
    let whole = Whereabouts::Item {
        workspace: id(WORKSPACE),
        project: Some(id(PROJECT)),
        id: id(PLAN),
    };
    assert_eq!(person.whereabouts(id(PLAN)).await, Ok(Some(whole)));
}
