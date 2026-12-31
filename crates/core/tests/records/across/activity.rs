//! What was done is told to the person, with who did it, and can be taken back.

use std::path::Path;

use rusqlite::Connection;
use serde_json::{Value, from_value, json, to_value};
use strander_core::foundation::values::{GitHubRepository, Id, Line};
use strander_core::records::{
    Activity, AppName, Colour, FolderOnMac, FoundKind, ItemDetails, PinPage, RecordError, Records,
    ReviewAt, TicketSpot, TrackerAt, TrackerKey, Whereabouts,
};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const GOALS: usize = 1;

/// Of two parts that change by themselves: what it says, and where its screens start.
fn goals(text: &str, screens: &str) -> ItemDetails {
    from_value(json!({"title": "Under 400 ms", "content": {"kind": "document", "text": text, "screens": screens}}))
        .unwrap()
}

/// The records of a workspace with one project and a document in it, for the person and for an app.
async fn records() -> (tempfile::TempDir, Records, Records) {
    let folder = tempfile::tempdir().unwrap();
    let person = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (person.create_workspace(id(WORKSPACE), name, None).await).unwrap();
    let details = from_value(json!({"name": "Checkout", "description": ""})).unwrap();
    (person
        .create_project(id(WORKSPACE), id(PROJECT), details, Colour::Blue)
        .await)
        .unwrap();
    let created = person.create_item(
        id(WORKSPACE),
        Some(id(PROJECT)),
        id(GOALS),
        None,
        goals("", "headings"),
    );
    created.await.unwrap();
    let app = person.for_app(AppName::parse("Claude Code").unwrap());
    (folder, person, app)
}

/// Personal, which every person has.
async fn personal(records: &Records) -> Id {
    records.list_workspaces().await.unwrap()[0].id
}

async fn change(records: &Records, revision: u32, details: ItemDetails) {
    let project = Some(id(PROJECT));
    let changed = records.change_item(id(WORKSPACE), project, id(GOALS), revision, details);
    changed.await.unwrap();
}

async fn written(records: &Records) -> (u32, ItemDetails) {
    let project = Some(id(PROJECT));
    let item = records.read_item(id(WORKSPACE), project, id(GOALS)).await;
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
    change(&app, 1, goals("Ask once", "headings")).await;
    change(&app, 2, goals("Ask once", "breaks")).await;

    let all = activity(&person).await;
    let claude = Some("Claude Code");
    assert_eq!(
        told(&all),
        [
            (claude, json!({"do": "change", "parts": ["screens"]})),
            (claude, json!({"do": "change", "parts": ["text"]})),
            (None, json!({"do": "create"})),
        ]
    );
    let changed = person.read_change(id(WORKSPACE), all[1].id).await.unwrap();
    let states = to_value(changed.unwrap().states).unwrap();
    assert_eq!(states["before"]["content"]["text"], "");
    assert_eq!(states["after"]["content"]["text"], "Ask once");

    // The earlier one goes back, and the later one stays.
    (person.undo_change(id(WORKSPACE), all[1].id).await).unwrap();
    assert_eq!(written(&person).await, (4, goals("", "breaks")));
    let after = activity(&person).await;
    assert_eq!(after.len(), 3, "the undoing is told with what it undid");
    let undoing = after[1].undone_by.expect("it is undone");
    assert_eq!(after[0].undone_by, None);
    let again = person.undo_change(id(WORKSPACE), all[1].id).await;
    assert_eq!(again, Err(RecordError::ChangeUndone));

    // To undo that does it again.
    (person.undo_change(id(WORKSPACE), undoing).await).unwrap();
    assert_eq!(written(&person).await.1, goals("Ask once", "breaks"));
    assert_eq!(activity(&person).await[1].undone_by, None);
    (person.undo_change(id(WORKSPACE), all[1].id).await).unwrap();
    assert_eq!(written(&person).await.1, goals("", "breaks"));
}

#[tokio::test]
async fn should_never_take_back_over_what_somebody_wrote_since() {
    let (_folder, person, app) = records().await;
    change(&app, 1, goals("Ask once", "headings")).await;
    change(&person, 2, goals("Ask once, at night", "headings")).await;
    let all = activity(&person).await;
    assert_eq!(
        told(&all)[0],
        (None, json!({"do": "change", "parts": ["text"]}))
    );

    let undone = person.undo_change(id(WORKSPACE), all[1].id).await;

    assert_eq!(undone, Err(RecordError::ChangedSince));
    assert_eq!(
        written(&person).await,
        (3, goals("Ask once, at night", "headings"))
    );
}

#[tokio::test]
async fn should_take_back_what_an_app_created_while_nobody_else_wrote_in_it() {
    let (_folder, person, app) = records().await;
    let project = Some(id(PROJECT));
    let text = |text: &str| -> ItemDetails {
        from_value(json!({"title": "Notes", "content": {"kind": "document", "text": text, "screens": "headings"}}))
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

    // The person is not offered to undo what would take their own text with it.
    let kept = async || {
        let all = activity(&person).await.into_iter();
        let creations = all.filter(|one| creations.contains(&one.id));
        creations.map(|one| one.is_kept).collect::<Vec<_>>()
    };
    assert_eq!(kept().await, [true, false]);
    let undone = person.undo_change(id(WORKSPACE), creations[0]).await;
    assert_eq!(undone, Err(RecordError::ChangedSince));
    (person.undo_change(id(WORKSPACE), creations[1]).await).unwrap();

    let gone = person.read_item(id(WORKSPACE), project, id(2)).await;
    assert_eq!(gone, Err(RecordError::ItemNotFound));
    let left = person.read_item(id(WORKSPACE), project, id(3)).await;
    assert_eq!(left.unwrap().details, text("Two"));
    let again = person.undo_change(id(WORKSPACE), creations[1]).await;
    assert_eq!(again, Err(RecordError::ChangeUndone));

    // What an app takes back itself is told, without a word of what it was.
    let created = app.create_item(id(WORKSPACE), project, id(4), None, text(""));
    created.await.unwrap();
    let last = activity(&person).await.swap_remove(0);
    app.undo_change(id(WORKSPACE), last.id).await.unwrap();
    let told = activity(&person).await.swap_remove(0);
    assert_eq!(
        to_value(&told.did).unwrap(),
        json!({"do": "take-back", "what": "document"})
    );
    assert_eq!(to_value(&told.place).unwrap()["in"], "project");
    let stays = person.undo_change(id(WORKSPACE), told.id).await;
    assert_eq!(stays, Err(RecordError::ChangeStays));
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
    (app.link_ticket(at, id(12), id(GOALS), true).await).unwrap();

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
async fn should_tell_what_the_person_wrote_in_a_ticket_right_before_it_left_its_sprint() {
    let (_folder, person, app) = records().await;
    let at = tracker(&person).await;
    let sprints = from_value(json!({"name": "Checkout", "usesSprints": true})).unwrap();
    person.change_tracker(at, 1, sprints).await.unwrap();
    let sprint = person.read_board(at).await.unwrap().sprints.remove(0);
    let into = vec![from_value(json!({"name": "sprint", "value": sprint.id})).unwrap()];
    (app.arrange_ticket(at, id(11), into, None).await).unwrap();
    let start = person.start_sprint(at, sprint.id, 1, sprint.details);
    start.await.unwrap();
    let text = from_value(json!({"title": "Price at once", "description": "In euros"})).unwrap();
    person.change_ticket(at, id(11), 1, text).await.unwrap();
    let written = activity(&person).await[0].clone();

    person.finish_sprint(at, sprint.id, None).await.unwrap();

    assert_eq!(activity(&person).await[0], written);
    (person.undo_change(id(WORKSPACE), written.id).await).unwrap();
    let ticket = person.read_ticket(at, id(11)).await.unwrap();
    assert_eq!(ticket.description.as_str(), "");
}

/// The change that was made last, also one that is not told.
async fn last_change(records: &Records, marker: usize) -> u32 {
    let details = json!({"title": "Marker", "content": {"kind": "document", "text": "", "screens": "headings"}});
    let project = Some(id(PROJECT));
    let details = from_value(details).unwrap();
    let created = records.create_item(id(WORKSPACE), project, id(marker), None, details);
    created.await.unwrap();
    activity(records).await[0].id - 1
}

#[tokio::test]
async fn should_say_that_what_was_deleted_in_a_tracker_stays_deleted() {
    let (_folder, person, _app) = records().await;
    let at = tracker(&person).await;
    let line = |text: &str| Line::parse(text).unwrap();
    let mut marker = 0x500;
    let mut changes = vec![];
    macro_rules! step {
        ($name:expr, $does:expr) => {
            $does.await.unwrap();
            marker += 1;
            changes.push(($name, last_change(&person, marker).await));
        };
    }
    let undo_all = async |changes: &[(&'static str, u32)]| {
        for (name, change) in changes {
            let undone = person.undo_change(id(WORKSPACE), *change).await;
            assert_eq!(undone, Err(RecordError::ChangeStays), "{name}");
        }
    };

    // What is in a tracker, while the tracker is there.
    let ticket = id(11);
    let said = |text: &str| from_value(json!(text)).unwrap();
    let days = json!({"goal": "", "days": {"first": "2027-01-04", "last": "2027-01-17"}});
    let days = || from_value(days.clone()).unwrap();
    step!(
        "add a criterion",
        person.add_criterion(at, ticket, id(21), line("Once"))
    );
    step!(
        "tick a criterion",
        person.change_criterion(at, ticket, id(21), line("Once"), true)
    );
    step!(
        "delete a criterion",
        person.delete_criterion(at, ticket, id(21))
    );
    step!(
        "comment",
        person.add_comment(at, ticket, id(31), said("96 ms"))
    );
    step!(
        "change a comment",
        person.change_comment(at, ticket, id(31), 1, said("90 ms"))
    );
    step!(
        "delete a comment",
        person.delete_comment(at, ticket, id(31), 2)
    );
    step!("create a sprint", person.create_sprint(at, id(41), days()));
    step!("delete a sprint", person.delete_sprint(at, id(41), 1));
    undo_all(&changes).await;

    // The tracker with all that is in it.
    let doing = person.read_board(at).await.unwrap().tracker.columns[1].id;
    let details = from_value(json!({"name": "Payments", "usesSprints": true})).unwrap();
    step!("change a tracker", person.change_tracker(at, 1, details));
    step!(
        "rename a column",
        person.rename_column(at, doing, Line::parse("Building").unwrap())
    );
    step!(
        "add another criterion",
        person.add_criterion(at, ticket, id(22), line("Twice"))
    );
    step!(
        "comment again",
        person.add_comment(at, ticket, id(32), said("80 ms"))
    );
    step!(
        "create another sprint",
        person.create_sprint(at, id(42), days())
    );
    let revision = person.read_board(at).await.unwrap().tracker.revision;
    step!("delete a tracker", person.delete_tracker(at, revision));
    undo_all(&changes).await;
}

/// A pull request of a codebase that the person linked to the project.
async fn pull_request(folder: &Path, person: &Records) -> ReviewAt {
    let code = folder.join("shop");
    std::fs::create_dir(&code).unwrap();
    let own = folder.join("nothing");
    let code = FolderOnMac::choose(&code, "/nowhere".as_ref(), &[&own]).unwrap();
    let codebase = id(0xf1);
    (person
        .link_codebase(id(WORKSPACE), id(PROJECT), codebase, code)
        .await)
        .unwrap();
    ReviewAt {
        workspace: id(WORKSPACE),
        project: id(PROJECT),
        codebase,
        repository: GitHubRepository::parse("acme/shop").unwrap(),
        number: 128,
    }
}

#[tokio::test]
async fn should_take_back_a_comment_on_a_pull_request_that_was_changed_and_changed_back() {
    let (folder, person, app) = records().await;
    let at = pull_request(folder.path(), &person).await;
    let comment = id(0xf3);
    let spot = json!({"commit": "a".repeat(40), "path": "src/pay.ts", "side": "after", "from": 1, "to": 1});
    let text = |text: &str| from_value(json!(text)).unwrap();
    let said = async || {
        let review = person.read_review(at.clone()).await.unwrap();
        (review.comments.iter())
            .map(|comment| comment.text.as_str().to_owned())
            .collect::<Vec<_>>()
    };
    let undo = async |change| person.undo_change(id(WORKSPACE), change).await.unwrap();
    let spot = from_value(spot).unwrap();
    let added = app.add_review_comment(at.clone(), comment, spot, text("Why?"));
    added.await.unwrap();
    let changed = app.change_review_comment(at.clone(), comment, 1, text("Why twice?"));
    changed.await.unwrap();
    let all = activity(&person).await;

    undo(all[0].id).await;
    assert_eq!(said().await, ["Why?"]);
    undo(activity(&person).await[0].undone_by.unwrap()).await;
    assert_eq!(said().await, ["Why twice?"]);
    undo(all[0].id).await;
    assert!(!activity(&person).await[1].is_kept, "nobody built on it");
    undo(all[1].id).await;
    assert_eq!(said().await, [""; 0]);
}

#[tokio::test]
async fn should_take_back_and_do_again_the_link_of_a_ticket_to_a_pull_request() {
    let (folder, person, app) = records().await;
    let at = tracker(&person).await;
    let to = pull_request(folder.path(), &person).await;
    let codebase = to.codebase;
    let links = async || {
        let ticket = person.read_ticket(at, id(12)).await.unwrap();
        ticket.summary.pull_requests
    };

    (app.link_pull_request(at, id(12), id(0xf2), to.clone())
        .await)
        .unwrap();
    let there = links().await;
    let linked = activity(&person).await[0].clone();
    assert_eq!(to_value(&linked.did).unwrap(), json!({"do": "link"}));
    (app.undo_change(id(WORKSPACE), linked.id).await).unwrap();
    assert_eq!(links().await, []);
    let all = activity(&person).await;
    assert_eq!(
        all[0].id, linked.id,
        "a link that went is told by its own line"
    );

    let undoing = all[0].undone_by.unwrap();
    (person.undo_change(id(WORKSPACE), undoing).await).unwrap();
    assert_eq!(links().await, there);
    (app.unlink_pull_request(at, id(12), id(0xf2)).await).unwrap();
    let unlinked = activity(&person).await[0].clone();
    assert_eq!(to_value(&unlinked.did).unwrap(), json!({"do": "unlink"}));
    let gone = person.undo_change(id(WORKSPACE), linked.id).await;
    assert_eq!(gone, Err(RecordError::ChangedSince));

    // A ticket that is deleted leaves no name of a repository behind.
    let link = app.link_pull_request(at, id(11), id(0xf4), to.clone());
    link.await.unwrap();
    person.delete_ticket(at, id(11), 1).await.unwrap();
    let database = Connection::open(folder.path().join("strander.db")).unwrap();
    let of_repository =
        "SELECT count(*) FROM changes WHERE record = 'pullrequest' AND record_id = ?1
                         AND coalesce(before, after) IS NOT NULL";
    let of_repository = |ticket| -> usize {
        (database.query_row(of_repository, [id(ticket).to_string()], |row| row.get(0))).unwrap()
    };
    assert_eq!([11, 12].map(of_repository), [0, 4]);

    // Without the codebase there is nothing to link to any more.
    (person
        .unlink_codebase(id(WORKSPACE), id(PROJECT), codebase)
        .await)
        .unwrap();
    let nowhere = person.undo_change(id(WORKSPACE), unlinked.id).await;
    assert_eq!(nowhere, Err(RecordError::CodebaseNotFound));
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

    assert!(all.iter().all(|one| one.is_kept == (one.id == of(14))));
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
    change(&app, 1, goals("Ask once", "headings")).await;
    let name = Line::parse("Private").unwrap();
    (person.create_workspace(id(0xa2), name, None).await).unwrap();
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
        goals("Die Übertragung bleibt offen\n\nPrice it", "headings"),
    )
    .await;
    let find = async |text: &str| {
        let found = person.search(Line::parse(text).unwrap(), 10).await.unwrap();
        found
            .into_iter()
            .map(|one| (one.title, one.excerpt))
            .collect::<Vec<_>>()
    };

    let excerpt = Some("Die Übertragung bleibt offen Price it".to_owned());
    assert_eq!(
        find("übertragung 400").await,
        [("Under 400 ms".to_owned(), excerpt)]
    );
    assert_eq!(find("chk-2").await, [("Price at once".to_owned(), None)]);
    let price = find("price").await;
    assert_eq!(price.len(), 3);
    assert_eq!(price[2].0, "Under 400 ms", "the names come first");
    assert_eq!(find("headings").await, []);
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
        id: id(GOALS),
    };
    assert_eq!(person.whereabouts(id(GOALS)).await, Ok(Some(whole)));
}

#[tokio::test]
async fn should_find_only_what_is_in_the_workspace_or_the_project_that_is_looked_through() {
    let (_folder, person, _) = records().await;
    let at = tracker(&person).await;
    let own = |title: &str, text: &str| {
        let content = json!({"kind": "document", "text": text, "screens": "headings"});
        from_value::<ItemDetails>(json!({"title": title, "content": content})).unwrap()
    };
    let of_workspace = person.create_item(
        id(WORKSPACE),
        None,
        id(2),
        None,
        own("Mine", "Ask about the PRICE"),
    );
    of_workspace.await.unwrap();
    let other = Line::parse("Other").unwrap();
    person
        .create_workspace(id(0xa2), other, None)
        .await
        .unwrap();
    let elsewhere = person.create_item(id(0xa2), None, id(3), None, own("Price", ""));
    elsewhere.await.unwrap();
    let find = async |project: Option<Id>, text: &str, most: usize| {
        let sought = Line::parse(text).unwrap();
        let found = person.search_in(id(WORKSPACE), project, sought, most).await;
        to_value(found.unwrap()).unwrap()
    };

    let all = find(None, "price", 10).await;
    let mine = json!({"id": id(2), "projectId": null, "what": {"type": "item", "kind": "document"},
        "title": "Mine", "excerpt": "Ask about the PRICE"});
    assert_eq!(all["items"], json!({"records": [mine], "isCut": false}));
    let ticket = &all["tickets"]["records"][0];
    assert_eq!(ticket["projectId"], json!(id(PROJECT)));
    assert_eq!(ticket["what"]["trackerId"], json!(at.id));
    let first = find(None, "price", 1).await;
    assert_eq!(first["tickets"]["records"], json!([ticket]));
    assert_eq!(first["tickets"]["isCut"], true);

    let projects = find(None, "checkout", 10).await;
    assert_eq!(projects["projects"]["records"][0]["id"], json!(id(PROJECT)));
    let within = find(Some(id(PROJECT)), "checkout", 10).await;
    assert_eq!(within["projects"]["records"], json!([]));
    let named = find(Some(id(PROJECT)), "chk", 10).await;
    assert_eq!(
        named["tickets"]["records"][0]["what"],
        json!({"type": "tracker", "key": "CHK"})
    );
    let within = find(Some(id(PROJECT)), "price", 10).await;
    assert_eq!(within["items"]["records"], json!([]));

    let sought = Line::parse("price").unwrap();
    let wrong = (person.search_in(id(0xa2), Some(id(PROJECT)), sought, 10)).await;
    assert_eq!(wrong, Err(RecordError::ProjectNotFound));
}

#[tokio::test]
async fn should_look_up_what_a_link_names_in_its_own_workspace_alone() {
    let (_folder, person, _) = records().await;
    let at = tracker(&person).await;
    let content = json!({"kind": "document", "text": "", "screens": "headings"});
    let details = from_value(json!({"title": "Notes", "content": content})).unwrap();
    let project = Some(id(PROJECT));
    let made = person.create_item(id(WORKSPACE), project, id(4), None, details);
    made.await.unwrap();
    let other = Line::parse("Other").unwrap();
    person
        .create_workspace(id(0xa2), other, None)
        .await
        .unwrap();
    let look_up = async |workspace: usize, one: Id| {
        let found = person.look_up(id(workspace), one).await.unwrap();
        to_value(found.map(|found| (found.what, found.title, found.project_id))).unwrap()
    };

    let project = json!(id(PROJECT));
    let item = json!([{"type": "item", "kind": "document"}, "Notes", project]);
    assert_eq!(look_up(WORKSPACE, id(4)).await, item);
    let found = look_up(WORKSPACE, at.id).await;
    assert_eq!(found[0], json!({"type": "tracker", "key": "CHK"}));
    assert_eq!(found[2], project);
    let named = look_up(WORKSPACE, id(PROJECT)).await;
    assert_eq!(named, json!([{"type": "project"}, "Checkout", null]));

    let board = person.read_board(at).await.unwrap();
    let ticket = &board.tickets[0];
    let found = look_up(WORKSPACE, ticket.id).await;
    assert_eq!(
        found[0]["name"],
        json!(format!("CHK-{}", ticket.ticket_number))
    );
    assert_eq!(found[0]["trackerId"], json!(at.id));

    for one in [id(4), at.id, id(PROJECT), ticket.id] {
        assert_eq!(look_up(0xa2, one).await, json!(null));
    }
    assert_eq!(look_up(WORKSPACE, id(0xff)).await, json!(null));
    let nowhere = person.look_up(id(0xa3), id(4)).await;
    assert_eq!(nowhere, Err(RecordError::WorkspaceNotFound));
}

#[tokio::test]
async fn should_find_what_a_canvas_says_and_not_how_it_is_drawn() {
    let (_folder, person, _) = records().await;
    let side = json!({"x": 0, "y": 0, "width": 200, "height": 100, "colour": "green"});
    let mut card = side.clone();
    card["type"] = "text".into();
    card["id"] = json!(id(0x51));
    card["text"] = "Pay once".into();
    let mut shape = side;
    shape["type"] = "shape".into();
    shape["id"] = json!(id(0x52));
    shape["shape"] = "decision".into();
    shape["name"] = "In stock?".into();
    shape["stereotype"] = "".into();
    shape["fields"] = json!([]);
    shape["methods"] = json!([]);
    let line = json!({"id": id(0x53), "fromNode": id(0x51), "fromSide": "right", "fromEnd": "none",
        "toNode": id(0x52), "toSide": "left", "toEnd": "arrow", "colour": null, "label": "then",
        "style": "solid", "fromLabel": "", "toLabel": "", "bends": []});
    let content =
        json!({"kind": "canvas", "nodes": [card, shape], "edges": [line], "background": "dots"});
    let details = from_value(json!({"title": "Flow", "content": content})).unwrap();
    let project = Some(id(PROJECT));
    let made = person.create_item(id(WORKSPACE), project, id(4), None, details);
    made.await.unwrap();
    let found = async |text: &str| {
        let sought = Line::parse(text).unwrap();
        let found = person.search_in(id(WORKSPACE), project, sought, 10).await;
        found.unwrap().items.records.len()
    };

    for said in ["pay once", "in stock", "then"] {
        assert_eq!(found(said).await, 1, "{said}");
    }
    for drawn in ["decision", "green", "arrow", "dots", "shape", "0193b5e2"] {
        assert_eq!(found(drawn).await, 0, "{drawn}");
    }
}

/// All that there is, without what counts or dates a change. What has a place stands in its order.
async fn everything(records: &Records, trackers: &[TrackerAt]) -> Value {
    let project = Some(id(PROJECT));
    let mut rows = json!([null, null]);
    let folders = records.list_folders(id(WORKSPACE), project).await.unwrap();
    let items = records.list_items(id(WORKSPACE), project).await.unwrap();
    let mut beside: Vec<_> = (folders.iter())
        .map(|folder| {
            (
                folder.place,
                json!([folder.id, folder.parent_id, folder.name]),
            )
        })
        .chain(
            (items.iter()).map(|item| (item.place, json!([item.id, item.folder_id, item.title]))),
        )
        .collect();
    // Only what is in one folder stands in an order.
    beside.sort_by_key(|(place, row)| (row[1].to_string(), *place));
    rows[0] = beside.into_iter().map(|(_, row)| row).collect();
    rows[1] = json!(records.list_projects(id(WORKSPACE)).await.unwrap());
    let notes = records.list_pinned_notes(id(WORKSPACE), project).await;
    rows.as_array_mut().unwrap().push(json!(notes.unwrap()));
    for project in [project, None] {
        let pins = records.list_pins(id(WORKSPACE), project).await.unwrap();
        rows.as_array_mut().unwrap().push(json!(pins));
    }
    for at in trackers {
        let board = records.read_board(*at).await;
        rows.as_array_mut().unwrap().push(json!(board.ok()));
    }
    clear(&mut rows);
    rows
}

fn clear(value: &mut Value) {
    match value {
        Value::Array(all) => all.iter_mut().for_each(clear),
        Value::Object(fields) => {
            for name in ["revision", "updatedAt", "doneAt", "place"] {
                if fields.get(name).is_some_and(|value| !value.is_null()) {
                    fields.insert(name.to_owned(), json!("some"));
                }
            }
            fields.values_mut().for_each(clear);
        }
        _ => {}
    }
}

/// Everything that an app can do beside writing goes back step by step, and can be done again step by step.
#[tokio::test]
async fn should_take_back_and_do_again_all_that_an_app_did_around_the_items() {
    let (_folder, person, app) = records().await;
    let at = tracker(&person).await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let line = |text: &str| Line::parse(text).unwrap();
    let sprints = from_value(json!({"name": "Checkout", "usesSprints": true})).unwrap();
    person.change_tracker(at, 1, sprints).await.unwrap();
    let sprint = person.read_board(at).await.unwrap().sprints[0].id;
    let into = vec![from_value(json!({"name": "sprint", "value": sprint})).unwrap()];
    (person.arrange_ticket(at, id(11), into, None).await).unwrap();
    for (new, title) in [(2, "Beta"), (3, "Alpha")] {
        let details = from_value(
            json!({"title": title, "content": {"kind": "document", "text": "", "screens": "headings"}}),
        );
        let details = details.unwrap();
        (person
            .create_item(workspace, project, id(new), None, details)
            .await)
            .unwrap();
    }
    let freeze = |text: &str| from_value(json!({"title": "Freeze", "text": text})).unwrap();
    let posted = person.create_pinned_note(workspace, project, id(0xd2), freeze("Friday"));
    posted.await.unwrap();

    let all = [at];
    let mut states = vec![everything(&person, &all).await];
    macro_rules! step {
        ($does:expr) => {
            $does.await.unwrap();
            states.push(everything(&person, &all).await);
        };
    }
    let details = from_value(json!({"name": "Checkout 2", "description": "Faster"})).unwrap();
    let teal = from_value(json!("teal")).unwrap();
    step!(app.change_project(workspace, id(PROJECT), 1, details, teal));
    step!(app.create_folder(workspace, project, id(0xe1), None, line("Notes")));
    step!(app.move_item(workspace, project, id(2), Some(id(0xe1)), None));
    step!(app.move_item(workspace, project, id(3), Some(id(0xe1)), None));
    step!(app.sort_folder(workspace, project, Some(id(0xe1))));
    step!(app.change_folder(workspace, project, id(0xe1), 1, line("Old notes")));
    step!(app.move_folder(workspace, project, id(0xe1), None, Some(id(GOALS))));
    step!(app.change_pinned_note(workspace, project, id(0xd2), 1, freeze("Monday")));
    step!(app.create_pinned_note(workspace, project, id(0xd3), freeze("")));
    step!(app.set_pin(workspace, project, id(2), PinPage::Home, true));
    step!(app.set_pin(workspace, project, at.id, PinPage::Project, true));
    step!(app.set_pin(workspace, project, id(2), PinPage::Home, false));
    let details = from_value(json!({"name": "Payments", "usesSprints": true})).unwrap();
    step!(app.change_tracker(at, 2, details));
    let doing = person.read_board(at).await.unwrap().tracker.columns[1].id;
    step!(app.rename_column(at, doing, Line::parse("Building").unwrap()));
    let days = json!({"goal": "Ship", "days": {"first": "2027-01-04", "last": "2027-01-17"}});
    step!(app.start_sprint(at, sprint, 1, from_value(days).unwrap()));
    step!(app.finish_sprint(at, sprint, None));

    let done: Vec<_> = (activity_of_workspace(&person).await.into_iter())
        .filter(|one| one.app.is_some())
        .collect();
    let what: Vec<_> = (done.iter().rev())
        .map(|one| to_value(&one.did).unwrap()["do"].clone())
        .collect();
    assert_eq!(
        json!(what),
        json!([
            "change",
            "create",
            "move-into",
            "move-into",
            "sort",
            "change",
            "reorder",
            "change",
            "create",
            "pin",
            "pin",
            "unpin",
            "change",
            "rename-column",
            "start-sprint",
            "finish-sprint"
        ])
    );

    for (one, state) in done.iter().zip(states.windows(2).rev()) {
        let undo = async |change: u32, state: &Value| {
            person.undo_change(workspace, change).await.unwrap();
            assert_eq!(&everything(&person, &all).await, state, "{:?}", one.did);
        };
        undo(one.id, &state[0]).await;
        let listed = activity_of_workspace(&person).await;
        // What was created is gone, and not there to be made again.
        if let Some(undone) = listed.iter().find(|other| other.id == one.id) {
            undo(undone.undone_by.unwrap(), &state[1]).await;
            undo(one.id, &state[0]).await;
        }
    }
}

async fn activity_of_workspace(records: &Records) -> Vec<Activity> {
    let all = records.list_activity(id(WORKSPACE), None, 100).await;
    all.unwrap()
}

#[tokio::test]
async fn should_take_back_what_an_app_created_with_all_that_it_put_into_it() {
    let (_folder, person, app) = records().await;
    let workspace = id(WORKSPACE);

    // A tracker of the app with its own tickets goes, and one with a ticket of the person stays.
    let at = tracker(&app).await;
    create_ticket(&person, at, 13).await;
    let all = activity_of_workspace(&person).await;
    let made = all.iter().find(|one| {
        let place = to_value(&one.place).unwrap();
        place["in"] == "tracker" && to_value(&one.did).unwrap()["do"] == "create"
    });
    let made = made.unwrap().id;
    let kept = person.undo_change(workspace, made).await;
    assert_eq!(kept, Err(RecordError::ChangedSince));
    person.delete_ticket(at, id(13), 1).await.unwrap();
    person.undo_change(workspace, made).await.unwrap();
    assert!(person.read_board(at).await.is_err());

    // The same for a project.
    let details = from_value(json!({"name": "New", "description": ""})).unwrap();
    app.create_project(workspace, id(0xb2), details, Colour::Blue)
        .await
        .unwrap();
    let project = Some(id(0xb2));
    let new = app.create_item(workspace, project, id(50), None, goals("", "headings"));
    new.await.unwrap();
    let all = activity_of_workspace(&person).await;
    let made = all
        .iter()
        .find(|one| to_value(&one.place).unwrap()["in"] == "project");
    let made = made.unwrap().id;
    let changed = person.change_item(workspace, project, id(50), 1, goals("Mine", "headings"));
    changed.await.unwrap();
    let kept = person.undo_change(workspace, made).await;
    assert_eq!(kept, Err(RecordError::ChangedSince));
    person
        .delete_item(workspace, project, id(50), 2)
        .await
        .unwrap();
    person.undo_change(workspace, made).await.unwrap();
    assert_eq!(person.list_projects(workspace).await.unwrap().len(), 1);
}

#[tokio::test]
async fn should_tell_once_that_an_app_took_back_a_tracker_with_its_first_sprint() {
    let (_folder, person, app) = records().await;
    let at = TrackerAt {
        workspace_id: id(WORKSPACE),
        project_id: id(PROJECT),
        id: id(0xc1),
    };
    let details = from_value(json!({"name": "Checkout", "usesSprints": true})).unwrap();
    let tracker = app.create_tracker(at, TrackerKey::parse("CHK").unwrap(), details);
    tracker.await.unwrap();

    let made = activity(&person).await[0].id;
    app.undo_change(id(WORKSPACE), made).await.unwrap();

    let all = activity(&person).await;
    let gone = (
        Some("Claude Code"),
        json!({"do": "take-back", "what": "tracker"}),
    );
    assert_eq!(told(&all), [gone, (None, json!({"do": "create"}))]);
}

#[tokio::test]
async fn should_take_back_and_do_again_what_an_app_did_to_a_reminder() {
    let (_folder, person, app) = records().await;
    let mine = personal(&person).await;
    let says =
        |text: &str| from_value(json!({"text": text, "day": "2027-01-11", "time": null})).unwrap();
    app.create_reminder(mine, id(1), says("Call"))
        .await
        .unwrap();
    app.change_reminder(mine, id(1), 1, says("Call again"), false)
        .await
        .unwrap();
    app.change_reminder(mine, id(1), 2, says("Call again"), true)
        .await
        .unwrap();
    let done = person.list_activity(mine, None, 100).await.unwrap();
    assert_eq!(
        told(&done)
            .into_iter()
            .map(|(_, did)| did["do"].clone())
            .collect::<Vec<_>>(),
        ["finish", "change", "create"]
    );
    let now = async || {
        let all = person.list_reminders(mine).await.unwrap();
        all.first()
            .map(|one| (one.details.text.as_str().to_owned(), one.done_at.is_some()))
    };

    person.undo_change(mine, done[0].id).await.unwrap();
    assert_eq!(now().await, Some(("Call again".into(), false)));
    let again = person.list_activity(mine, None, 100).await.unwrap()[0].undone_by;
    person.undo_change(mine, again.unwrap()).await.unwrap();
    assert_eq!(now().await, Some(("Call again".into(), true)));
    person.undo_change(mine, done[0].id).await.unwrap();
    person.undo_change(mine, done[1].id).await.unwrap();
    assert_eq!(now().await, Some(("Call".into(), false)));
    person.undo_change(mine, done[2].id).await.unwrap();
    assert_eq!(now().await, None);
}

/// An app that may not use Personal is told of nothing in it, wherever it asks.
#[tokio::test]
async fn should_keep_personal_from_whoever_may_not_use_it() {
    let (_folder, person, app) = records().await;
    let mine = personal(&person).await;
    let details = from_value(json!({"name": "House", "description": "Under the hill"})).unwrap();
    (person
        .create_project(mine, id(0xb2), details, Colour::Blue)
        .await)
        .unwrap();
    let of_house = Some(id(0xb2));
    (person
        .create_item(mine, of_house, id(2), None, goals("Under", "headings"))
        .await)
        .unwrap();
    let at = TrackerAt {
        workspace_id: mine,
        project_id: id(0xb2),
        id: id(0xc2),
    };
    let key = TrackerKey::parse("HOUSE").unwrap();
    let about = from_value(json!({"name": "Under the roof", "usesSprints": false})).unwrap();
    person.create_tracker(at, key.clone(), about).await.unwrap();
    create_ticket(&person, at, 11).await;

    let without = app.without_personal();

    let names = async |records: &Records| {
        let all = records.list_workspaces().await.unwrap();
        all.iter()
            .map(|one| one.name.as_str().to_owned())
            .collect::<Vec<_>>()
    };
    assert_eq!(names(&app).await, ["Personal", "Acme"]);
    assert_eq!(names(&without).await, ["Acme"]);
    for hidden in [0xb2, 2, 0xc2, 11] {
        assert!(app.whereabouts(id(hidden)).await.unwrap().is_some());
        assert_eq!(without.whereabouts(id(hidden)).await, Ok(None));
    }
    assert_eq!(app.tickets_named(key.clone(), 1).await.unwrap().len(), 1);
    assert_eq!(without.tickets_named(key, 1).await, Ok(vec![]));
    let first = person.list_activity(mine, None, 9).await.unwrap().pop();
    let first = first.unwrap();
    assert_eq!(without.find_activity(first.id).await, Ok(None));
    let own = app.find_activity(first.id).await;
    assert_eq!(own, Ok(Some((mine, first))));
    let found = async |records: &Records, most: usize| {
        let found = records.search(Line::parse("under").unwrap(), most).await;
        found
            .unwrap()
            .iter()
            .map(|one| one.at.workspace())
            .collect::<Vec<_>>()
    };
    assert!(found(&app, 10).await.contains(&mine));
    assert_eq!(found(&without, 10).await, [id(WORKSPACE)]);
    assert_eq!(
        found(&without, 1).await,
        [id(WORKSPACE)],
        "it takes no room"
    );
}
