//! The databases that a released Strander wrote, one of every version, in `tests/fixtures/databases`. Each has what [`fill`]
//! writes, and is opened by every later Strander. A stored one never changes.
//!
//! After a new version, write its own with
//! `cargo test -p strander-core --test records -- --ignored store_the_database_of_this_version`.

use std::fs;
use std::path::Path;

use serde::Serialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, from_value, json, to_value};
use strander_core::foundation::values::{GitHubRepository, Id, Line, WebAddress};
use strander_core::records::{
    AppName, CodebaseFolder, Colour, PinPage, Records, ReviewAt, TicketSpot, TrackerAt, TrackerKey,
};
use strander_core::web_pages::WebPage;

use crate::support::id;

const FIXTURES: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/tests/fixtures/databases");
const ACME: usize = 0xa1;
const PRIVATE: usize = 0xa2;
const PROJECT: usize = 0xb1;
const PLAN: usize = 11;
const DOCUMENT: usize = 12;
const SCRATCH: usize = 13;
const PAGE: usize = 14;
const OUTER: usize = 1;
const INNER: usize = 2;
const TO_DO: usize = 21;
const DONE: usize = 22;
const TRACKER: usize = 0xc1;
const EPIC: usize = 41;
const STORY: usize = 42;
/// The first version with trackers.
const HAS_TRACKERS: u32 = 7;
/// The first version with files that are attached.
const HAS_ATTACHMENTS: u32 = 8;
/// The first version with more than four colours of projects.
const HAS_MORE_COLOURS: u32 = 9;
/// The first version in which an app can write.
const HAS_APPS: u32 = 10;
/// The first version that knows whether the worktrees of a codebase may be read.
const HAS_WORKTREES: u32 = 11;
/// The first version that knows whose pull requests may be read.
const HAS_PULL_REQUESTS: u32 = 12;
/// The first version that keeps reviews.
const HAS_REVIEWS: u32 = 13;
const HAS_PULL_REQUESTS_OF_TICKETS: u32 = 14;
/// The first version with announcements.
const HAS_ANNOUNCEMENTS: u32 = 15;
/// The first version in which something can be pinned.
const HAS_PINS: u32 = 16;
/// The first version with pages of HTML.
const HAS_PAGES: u32 = 17;
/// The first version in which a document can have a look of its own.
const HAS_LOOKS: u32 = 18;
/// The first version in which that look says how wide it is.
const HAS_WIDTHS: u32 = 20;
/// The first version in which a reminder can have a time.
const HAS_TIMES: u32 = 21;
/// The first version that keeps what the page of a link showed.
const HAS_PREVIEWS: u32 = 22;

fn line(text: &str) -> Line<80> {
    Line::parse(text).unwrap()
}

fn details<T: DeserializeOwned>(json: Value) -> T {
    from_value(json).unwrap()
}

fn plan() -> Value {
    json!({"title": "Under 400 ms", "content": {"kind": "plan", "goal": "Nobody waits", "approach": "",
        "decisions": [{"title": "Send receipts later", "why": "They are slow", "insteadOf": ""}],
        "steps": ["Keep the connection warm", "Measure"], "openQuestions": "Which bank?"}})
}

/// Version 1 does not say where a new screen starts, and is read with what a new document has.
fn document(text: &str) -> Value {
    json!({"title": "Raft", "content": {"kind": "document", "text": text, "screens": "headings"}})
}

fn scratch() -> Value {
    json!({"title": "scratch1", "content": {"kind": "scratch", "text": "Milk 🥛"}})
}

fn scratch_with_a_look() -> Value {
    let mut scratch = scratch();
    scratch["content"]["look"] = json!({"texture": true, "cable": false});
    scratch
}

fn scratch_with_a_width() -> Value {
    let mut scratch = scratch_with_a_look();
    scratch["content"]["look"]["width"] = json!("wide");
    scratch
}

/// Personal, which every person has.
async fn personal(records: &Records) -> Id {
    records.list_workspaces().await.unwrap()[0].id
}

async fn fill_look(records: &Records) {
    let look = details(scratch_with_a_look());
    let change = records.change_item(personal(records).await, None, id(SCRATCH), 1, look);
    change.await.unwrap();
}

async fn check_look(records: &Records) {
    let read = records
        .read_item(personal(records).await, None, id(SCRATCH))
        .await;
    has(
        &read.unwrap(),
        &json!({"details": scratch_with_a_look(), "revision": 2}),
    );
}

async fn fill_width(records: &Records) {
    let width = details(scratch_with_a_width());
    let change = records.change_item(personal(records).await, None, id(SCRATCH), 2, width);
    change.await.unwrap();
}

async fn check_width(records: &Records) {
    let read = records
        .read_item(personal(records).await, None, id(SCRATCH))
        .await;
    has(
        &read.unwrap(),
        &json!({"details": scratch_with_a_width(), "revision": 3}),
    );
}

async fn fill_time(records: &Records) {
    let what = details(json!({"text": "Ask Lina", "day": "2027-01-11", "time": "15:30"}));
    let change = records.change_reminder(personal(records).await, id(TO_DO), 1, what, false);
    change.await.unwrap();
}

/// One thing of every kind, and a change of most kinds.
async fn fill(records: &Records) {
    let (acme, project) = (id(ACME), Some(id(PROJECT)));
    (records.create_workspace(acme, line("Acme")).await).unwrap();
    (records.create_workspace(id(PRIVATE), line("Mine")).await).unwrap();
    (records
        .change_workspace(id(PRIVATE), 1, line("Private"))
        .await)
        .unwrap();
    let about = details(json!({"name": "Checkout", "description": "Ship it"}));
    let created = records.create_project(acme, id(PROJECT), about).await;
    let about = created.unwrap().details;
    let orange = records.change_project(acme, id(PROJECT), 1, about, Colour::Orange);
    orange.await.unwrap();

    let folder = records.create_folder(acme, project, id(OUTER), None, line("API"));
    folder.await.unwrap();
    let folder = records.create_folder(acme, project, id(INNER), Some(id(OUTER)), line("Old"));
    folder.await.unwrap();
    let item = records.create_item(acme, project, id(PLAN), Some(id(INNER)), details(plan()));
    item.await.unwrap();
    let item = records.create_item(acme, project, id(DOCUMENT), None, details(document("")));
    item.await.unwrap();
    let text = details(document("# One leader\n\nIt is \"elected\"."));
    let change = records.change_item(acme, project, id(DOCUMENT), 1, text);
    change.await.unwrap();
    let mine = personal(records).await;
    let item = records.create_item(mine, None, id(SCRATCH), None, details(scratch()));
    item.await.unwrap();
    (records
        .link_items(acme, project, id(DOCUMENT), id(PLAN))
        .await)
        .unwrap();
    // Before the folder, which was there first.
    let moved = records.move_item(acme, project, id(DOCUMENT), None, Some(id(OUTER)));
    moved.await.unwrap();

    for (reminder, text) in [(TO_DO, "Ask Lina"), (DONE, "Pay the rent")] {
        let what = json!({"text": text, "day": "2027-01-11"});
        let created = records.create_reminder(mine, id(reminder), details(what.clone()));
        created.await.unwrap();
        if reminder == DONE {
            let done = records.change_reminder(mine, id(reminder), 1, details(what), true);
            done.await.unwrap();
        }
    }
    fill_tracker(records).await;
    fill_attachment(records).await;
    fill_by_app(records).await;
    fill_codebase(records).await;
    fill_review(records).await;
    fill_linked_pull_request(records).await;
    fill_announcements(records).await;
    fill_pins(records).await;
    fill_page(records).await;
    fill_look(records).await;
    fill_width(records).await;
    fill_time(records).await;
    fill_preview(records).await;
}

fn web_page() -> WebPage {
    WebPage {
        title: Some("In search of an understandable consensus algorithm".into()),
        summary: None,
        picture: Some(vec![0xff, 0, 7]),
    }
}

fn raft() -> WebAddress {
    WebAddress::parse("https://raft.github.io/raft.pdf#page=3").unwrap()
}

async fn fill_preview(records: &Records) {
    let (acme, project) = (id(ACME), Some(id(PROJECT)));
    let kept = records.keep_link_preview(acme, project, id(DOCUMENT), raft(), web_page());
    kept.await.unwrap();
}

async fn check_preview(records: &Records, is_kept: bool) {
    let (acme, project) = (id(ACME), Some(id(PROJECT)));
    let read = records.read_link_preview(acme, project, id(DOCUMENT), raft());
    let read = read.await.unwrap();
    assert_eq!(read.is_some(), is_kept);
    if let Some(read) = read {
        has(
            &read,
            &json!({"title": web_page().title, "summary": null, "picture": "/wAH"}),
        );
    }
}

async fn fill_announcements(records: &Records) {
    for (announcement, project) in [(91, None), (92, Some(id(PROJECT)))] {
        let says = details(json!({"title": "Code freeze 🎉", "text": "Only fixes.\nAsk first."}));
        let made = records.create_announcement(id(ACME), project, id(announcement), says);
        made.await.unwrap();
    }
}

async fn fill_pins(records: &Records) {
    for page in [PinPage::Home, PinPage::Project] {
        let pin = records.set_pin(id(ACME), Some(id(PROJECT)), id(DOCUMENT), page, true);
        pin.await.unwrap();
    }
}

fn page() -> Value {
    json!({"title": "Load times", "content": {"kind": "page", "html": "<h1>Under 400 ms</h1>"}})
}

/// In the workspace itself, and pinned there.
async fn fill_page(records: &Records) {
    let made = records.create_item(id(ACME), None, id(PAGE), None, details(page()));
    made.await.unwrap();
    let pin = records.set_pin(id(ACME), None, id(PAGE), PinPage::Home, true);
    pin.await.unwrap();
}

async fn check_page(records: &Records) {
    let written = records.read_item(id(ACME), None, id(PAGE)).await.unwrap();
    has(&written, &json!({"details": page(), "revision": 1}));
    let pins = records.list_pins(id(ACME), None).await.unwrap();
    has(&pins[1], &json!({"id": id(PAGE), "kind": "page"}));
}

async fn check_pins(records: &Records) {
    for project in [None, Some(id(PROJECT))] {
        let pins = records.list_pins(id(ACME), project).await.unwrap();
        has(
            &pins[0],
            &json!({"id": id(DOCUMENT), "projectId": id(PROJECT), "kind": "document"}),
        );
    }
}

async fn check_announcements(records: &Records) {
    for (announcement, project) in [(91, None), (92, Some(id(PROJECT)))] {
        let all = records.list_announcements(id(ACME), project).await.unwrap();
        assert_eq!(all.len(), 1);
        has(
            &all[0],
            &json!({"id": id(announcement), "revision": 1, "authorApp": null,
                "details": {"title": "Code freeze 🎉", "text": "Only fixes.\nAsk first."}}),
        );
    }
}

async fn fill_codebase(records: &Records) {
    let (acme, project) = (id(ACME), id(PROJECT));
    // It is on every machine, and nothing in it is read.
    let folder = CodebaseFolder::choose(Path::new("/usr"), Path::new("/nowhere"), &[]).unwrap();
    let linked = records.link_codebase(acme, project, id(81), folder);
    assert!(!linked.await.unwrap().reads_worktrees);
    let allowed = records.allow_worktrees(acme, project, id(81), true);
    allowed.await.unwrap();
    fill_pull_requests(records).await;
}

async fn fill_pull_requests(records: &Records) {
    let shop = GitHubRepository::parse("acme/shop");
    let allowed = records.allow_pull_requests(id(ACME), id(PROJECT), id(81), shop);
    allowed.await.unwrap();
}

async fn check_codebase(records: &Records) {
    let codebases = records.list_codebases(id(ACME), id(PROJECT)).await.unwrap();
    assert_eq!(codebases.len(), 1);
    has(
        &codebases[0],
        &json!({"id": id(81), "folder": "/usr", "readsWorktrees": true, "pullRequestsOf": "acme/shop"}),
    );
}

fn tracker() -> TrackerAt {
    TrackerAt {
        workspace_id: id(ACME),
        project_id: id(PROJECT),
        id: id(TRACKER),
    }
}

async fn fill_tracker(records: &Records) {
    let at = tracker();
    let about = details(json!({"name": "Checkout work", "usesSprints": true}));
    let key = TrackerKey::parse("PAY").unwrap();
    let board = records.create_tracker(at, key, about).await.unwrap();
    let sprint = records.read_board(at).await.unwrap().sprints[0].id;
    let last = TicketSpot { before_id: None };
    let epic = details(json!({"kind": "epic", "title": "Faster", "partOf": null}));
    let created = records.create_ticket(at, id(EPIC), epic, vec![], last);
    created.await.unwrap();
    let story = details(json!({"kind": "story", "title": "Price at once", "partOf": null}));
    let choices = json!([
        {"name": "epic", "value": id(EPIC)}, {"name": "sprint", "value": sprint},
        {"name": "column", "value": board.columns[3].id}, {"name": "priority", "value": "high"},
        {"name": "labels", "value": ["backend"]}, {"name": "points", "value": 5},
        {"name": "due", "value": "2027-01-11"}
    ]);
    let first = TicketSpot {
        before_id: Some(id(EPIC)),
    };
    let created = records.create_ticket(at, id(STORY), story, details(choices), first);
    created.await.unwrap();
    let text = details(json!({"title": "Price at once", "description": "Ask *once*."}));
    (records.change_ticket(at, id(STORY), 1, text).await).unwrap();
    let one = Line::parse("One request").unwrap();
    (records
        .add_criterion(at, id(STORY), id(51), one.clone())
        .await)
        .unwrap();
    let done = records.change_criterion(at, id(STORY), id(51), one, true);
    done.await.unwrap();
    let said = details(json!("96 ms 🎉"));
    (records.add_comment(at, id(STORY), id(61), said).await).unwrap();
    (records.link_ticket(at, id(STORY), id(PLAN), true).await).unwrap();
    let plan =
        details(json!({"goal": "Pay", "days": {"first": "2027-01-04", "last": "2027-01-17"}}));
    (records.start_sprint(at, sprint, 1, plan).await).unwrap();
    (records.finish_sprint(at, sprint, None).await).unwrap();
}

async fn fill_attachment(records: &Records) {
    let folder = tempfile::tempdir().unwrap();
    let file = folder.path().join("Offer 🎉.pdf");
    fs::write(&file, "400 ms").unwrap();
    let attached = records.attach_file(tracker(), id(STORY), id(71), file);
    attached.await.unwrap();
}

async fn fill_by_app(records: &Records) {
    let app = records.for_app(AppName::parse("Claude Code").unwrap());
    let said = details(json!("Done"));
    (app.add_comment(tracker(), id(STORY), id(62), said).await).unwrap();
}

async fn check_by_app(records: &Records) {
    let story = records.read_ticket(tracker(), id(STORY)).await.unwrap();
    let authors: Vec<_> = (story.comments.iter())
        .map(|comment| comment.author_app.as_ref().map(AppName::as_str))
        .collect();
    assert_eq!(authors, [None, Some("Claude Code")]);
    let done = records.list_activity(id(ACME), None, 3).await.unwrap();
    let app = AppName::parse("Claude Code").ok();
    assert!(done.iter().any(|one| one.app == app));
}

/// A stored database is without the files beside it.
async fn check_attachment(records: &Records) {
    let story = records.read_ticket(tracker(), id(STORY)).await.unwrap();
    let attachment = json!({"id": id(71), "name": "Offer 🎉.pdf", "size": 6, "canOpen": true});
    assert_eq!(story.attachments.len(), 1);
    has(&story.attachments[0], &attachment);
}

async fn check_tracker(records: &Records) {
    let board = to_value(records.read_board(tracker()).await.unwrap()).unwrap();
    let details = json!({"name": "Checkout work", "usesSprints": true});
    has(
        &board["tracker"],
        &json!({"key": "PAY", "revision": 1, "details": details}),
    );
    let sprint = json!({"number": 1, "state": "finished", "revision": 3,
        "details": {"goal": "Pay", "days": {"first": "2027-01-04", "last": "2027-01-17"}},
        "result": {"tickets": 1, "ticketsDone": 1, "points": 5, "pointsDone": 5}});
    has(&board["sprints"][0], &sprint);
    let story = records.read_ticket(tracker(), id(STORY)).await.unwrap();
    let story = to_value(story).unwrap();
    assert_eq!(story["summary"], board["tickets"][0]);
    has(
        &story["summary"],
        &json!({"id": id(STORY), "number": 2, "kind": "story", "title": "Price at once", "parentId": id(EPIC),
            "columnId": board["tracker"]["columns"][3]["id"], "sprintId": board["sprints"][0]["id"],
            "priority": "high", "labels": ["backend"], "points": 5, "due": "2027-01-11", "revision": 2}),
    );
    has(
        &story,
        &json!({"description": "Ask *once*.", "linked": [id(PLAN)],
            "criteria": [{"id": id(51), "text": "One request", "isDone": true}]}),
    );
    assert_eq!(story["comments"][0]["text"], "96 ms 🎉");
    assert_eq!(board["tickets"][1]["kind"], "epic");
}

fn review() -> ReviewAt {
    ReviewAt {
        workspace: id(ACME),
        project: id(PROJECT),
        codebase: id(81),
        repository: GitHubRepository::parse("acme/shop").unwrap(),
        number: 7,
    }
}

fn review_spot() -> Value {
    json!({"commit": "9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b9e8d7c6b", "path": "src/pay.ts",
        "side": "before", "from": 3, "to": 5})
}

async fn fill_review(records: &Records) {
    let (spot, text) = (details(review_spot()), details(json!("Twice? 🎉")));
    let added = records.add_review_comment(review(), id(91), spot, text);
    added.await.unwrap();
    let summary = records.write_summary(review(), 1, details(json!("Nice")));
    summary.await.unwrap();
}

async fn check_review(records: &Records) {
    let review = to_value(records.read_review(review()).await.unwrap()).unwrap();
    assert_eq!(review["summary"], "Nice");
    let mut comment = review_spot();
    comment["id"] = json!(id(91));
    comment["text"] = json!("Twice? 🎉");
    has(&review["comments"][0], &comment);
}

async fn fill_linked_pull_request(records: &Records) {
    let linked = records.link_pull_request(tracker(), id(STORY), id(95), review());
    linked.await.unwrap();
}

async fn check_linked_pull_request(records: &Records) {
    let story = records.read_ticket(tracker(), id(STORY)).await.unwrap();
    assert_eq!(
        to_value(story.summary.pull_requests).unwrap(),
        json!([{"id": id(95), "codebaseId": id(81), "repository": "acme/shop", "number": 7}])
    );
}

fn has(found: &impl Serialize, expected: &Value) {
    let found = to_value(found).unwrap();
    let expected = expected.as_object().unwrap();
    for (name, value) in expected {
        assert_eq!(&found[name], value, "{name} of {found:#}");
    }
}

/// Finds what [`fill`] wrote when it was at `version`.
async fn check(records: &Records, version: u32) {
    let (acme, project) = (id(ACME), Some(id(PROJECT)));
    let workspaces = records.list_workspaces().await.unwrap();
    // Every version before the first with Personal gets it, with the scratches and the reminders of all others.
    assert_eq!(workspaces.len(), 3);
    has(
        &workspaces[0],
        &json!({"revision": 1, "name": "Personal", "isPersonal": true}),
    );
    has(
        &workspaces[1],
        &json!({"id": id(ACME), "revision": 1, "name": "Acme", "isPersonal": false}),
    );
    has(
        &workspaces[2],
        &json!({"id": id(PRIVATE), "revision": 2, "name": "Private"}),
    );
    let mine = workspaces[0].id;
    let projects = records.list_projects(acme).await.unwrap();
    assert_eq!(projects.len(), 1);
    has(
        &projects[0],
        &json!({"id": id(PROJECT), "details": {"name": "Checkout", "description": "Ship it"}}),
    );
    let colour = if version < HAS_MORE_COLOURS {
        Colour::Teal
    } else {
        Colour::Orange
    };
    assert_eq!(projects[0].colour, colour);

    let folders = records.list_folders(acme, project).await.unwrap();
    assert_eq!(folders.len(), 2);
    let folder = |of: usize| folders.iter().find(|folder| folder.id == id(of)).unwrap();
    has(folder(OUTER), &json!({"name": "API", "parentId": null}));
    has(
        folder(INNER),
        &json!({"name": "Old", "parentId": id(OUTER)}),
    );

    let items = records.list_items(acme, project).await.unwrap();
    assert_eq!(items.len(), 2);
    for (of, linked) in [(PLAN, DOCUMENT), (DOCUMENT, PLAN)] {
        let item = items.iter().find(|item| item.id == id(of)).unwrap();
        has(item, &json!({"linked": [id(linked)]}));
    }
    let read = async |of, item| records.read_item(acme, of, id(item)).await.unwrap();
    let written = read(project, PLAN).await;
    has(
        &written,
        &json!({"details": plan(), "folderId": id(INNER), "revision": 1}),
    );
    let written = read(project, DOCUMENT).await;
    let text = document("# One leader\n\nIt is \"elected\".");
    has(
        &written,
        &json!({"details": text, "folderId": null, "revision": 2}),
    );
    assert!(
        to_value(&written).unwrap()["place"].as_i64()
            < to_value(folder(OUTER)).unwrap()["place"].as_i64()
    );
    if version < HAS_LOOKS {
        let written = records.read_item(mine, None, id(SCRATCH)).await.unwrap();
        has(&written, &json!({"details": scratch(), "projectId": null}));
        fill_look(records).await;
    }
    if version < HAS_WIDTHS {
        check_look(records).await;
        fill_width(records).await;
    }
    check_width(records).await;

    assert_eq!(records.list_reminders(acme).await, Ok(vec![]));
    let reminders = records.list_reminders(mine).await.unwrap();
    assert_eq!(reminders.len(), 2);
    let reminder =
        |of: usize| to_value(reminders.iter().find(|r| r.id == id(of)).unwrap()).unwrap();
    let (to_do, done) = (reminder(TO_DO), reminder(DONE));
    let (revision, time) = if version < HAS_TIMES {
        (1, Value::Null)
    } else {
        (2, json!("15:30"))
    };
    has(
        &to_do,
        &json!({"revision": revision, "details": {"text": "Ask Lina", "day": "2027-01-11", "time": time}}),
    );
    has(
        &done,
        &json!({"revision": 2, "details": {"text": "Pay the rent", "day": "2027-01-11", "time": null}}),
    );
    if version < HAS_TIMES {
        fill_time(records).await;
    }
    assert!(to_do["doneAt"].is_null() && done["doneAt"].is_string());
    check_preview(records, version >= HAS_PREVIEWS).await;

    if version >= HAS_TRACKERS {
        check_tracker(records).await;
    } else {
        let trackers = records.list_trackers(acme, id(PROJECT)).await;
        assert_eq!(trackers, Ok(vec![]));
        fill_tracker(records).await;
        check_tracker(records).await;
    }

    if version < HAS_ATTACHMENTS {
        let story = records.read_ticket(tracker(), id(STORY)).await.unwrap();
        assert_eq!(story.attachments, []);
        fill_attachment(records).await;
    }
    check_attachment(records).await;

    if version < HAS_APPS {
        fill_by_app(records).await;
    }
    check_by_app(records).await;

    if version < HAS_WORKTREES {
        fill_codebase(records).await;
    } else if version < HAS_PULL_REQUESTS {
        fill_pull_requests(records).await;
    }
    check_codebase(records).await;

    if version < HAS_REVIEWS {
        fill_review(records).await;
    }
    check_review(records).await;
    if version < HAS_PULL_REQUESTS_OF_TICKETS {
        fill_linked_pull_request(records).await;
    }
    check_linked_pull_request(records).await;
    if version < HAS_ANNOUNCEMENTS {
        fill_announcements(records).await;
    }
    check_announcements(records).await;
    if version < HAS_PINS {
        fill_pins(records).await;
    }
    check_pins(records).await;
    if version < HAS_PAGES {
        fill_page(records).await;
    }
    check_page(records).await;
}

/// SQLite has `user_version` there in the header of every database.
fn version_of(database: &[u8]) -> u32 {
    u32::from_be_bytes(database[60..64].try_into().unwrap())
}

#[tokio::test]
async fn should_open_the_database_of_every_version() {
    let mut opened = 0;
    for stored in fs::read_dir(FIXTURES).unwrap() {
        let folder = tempfile::tempdir().unwrap();
        let stored = stored.unwrap().path();
        println!("{}", stored.display());
        let version = version_of(&fs::read(&stored).unwrap());
        fs::copy(stored, folder.path().join("strander.db")).unwrap();
        let records = Records::new(folder.path());

        check(&records, version).await;

        // It is there to go on in, too.
        let text = details(document("Two leaders"));
        let change = records.change_item(id(ACME), Some(id(PROJECT)), id(DOCUMENT), 2, text);
        change.await.unwrap();
        opened += 1;
    }
    assert!(opened > 0);
}

#[tokio::test]
#[ignore = "it writes a file of the repository, once for each version of the database"]
async fn store_the_database_of_this_version() {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    fill(&records).await;
    check(&records, HAS_PREVIEWS).await;
    // The last one to close it puts everything into the one file.
    drop(records);
    assert!(!folder.path().join("strander.db-wal").exists());
    let written = fs::read(folder.path().join("strander.db")).unwrap();
    let version = version_of(&written);
    let stored = Path::new(FIXTURES).join(format!("version-{version}.db"));
    assert!(!stored.exists(), "version {version} is stored already");
    fs::create_dir_all(FIXTURES).unwrap();
    fs::write(stored, written).unwrap();
}
