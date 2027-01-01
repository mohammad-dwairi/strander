//! What is closed to AI is not there for an app, whatever it asks for and by whatever id.

use serde_json::{from_value, json};
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{
    AppName, Colour, Destination, ItemDetails, PinPage, PlaceToOpen, ProjectDetails, RecordError,
    Records, TicketSpot, TrackerAt, TrackerKey,
};

use crate::support::id;

const ACME: usize = 0xa1;
const OPEN: usize = 0xb1;
const CLOSED: usize = 0xb2;

fn details(name: &str) -> ProjectDetails {
    from_value(json!({"name": name, "description": "", "instructions": ""})).unwrap()
}

fn document(title: &str) -> ItemDetails {
    from_value(
        json!({"title": title, "content": {"kind": "document", "text": "", "screens": "headings"}}),
    )
    .unwrap()
}

fn place(workspace: Id, project: Option<usize>) -> PlaceToOpen {
    PlaceToOpen {
        workspace_id: workspace,
        project_id: project.map(id),
    }
}

fn tracker(workspace: Id, project: usize, last: usize) -> TrackerAt {
    TrackerAt {
        workspace_id: workspace,
        project_id: id(project),
        id: id(last),
    }
}

/// Fills a project with a document, which has the id after that of the project and ten, and a tracker with a ticket.
async fn fill(records: &Records, workspace: Id, project: usize, key: &str) {
    let (document_id, at) = (
        id(project + 0x10),
        tracker(workspace, project, project + 0x20),
    );
    let created = records.create_project(
        workspace,
        id(project),
        details(&format!("Under {key}")),
        Colour::Blue,
        None,
    );
    created.await.unwrap();
    let item = document(&format!("Under the {key}"));
    (records
        .create_item(workspace, Some(id(project)), document_id, None, item)
        .await)
        .unwrap();
    let about = from_value(json!({"name": format!("Under {key}"), "usesSprints": false})).unwrap();
    (records
        .create_tracker(at, TrackerKey::parse(key).unwrap(), about)
        .await)
        .unwrap();
    let start = from_value(json!({"kind": "task", "title": "Under it", "partOf": null})).unwrap();
    let last = TicketSpot { before_id: None };
    (records
        .create_ticket(at, id(project + 0x30), start, vec![], last)
        .await)
        .unwrap();
    (records
        .set_pin(
            workspace,
            Some(id(project)),
            document_id,
            PinPage::Home,
            true,
        )
        .await)
        .unwrap();
}

/// A workspace with one project that is open and one that is closed, for the person and for an app.
async fn records() -> (tempfile::TempDir, Records, Records) {
    let folder = tempfile::tempdir().unwrap();
    let person = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    person.create_workspace(id(ACME), name, None).await.unwrap();
    fill(&person, id(ACME), OPEN, "OPEN").await;
    fill(&person, id(ACME), CLOSED, "SHUT").await;
    let closed = person.open_to_ai(vec![place(id(ACME), Some(CLOSED))], false);
    closed.await.unwrap();
    let app = person.for_app(AppName::parse("Claude Code").unwrap());
    (folder, person, app)
}

async fn workspaces(records: &Records) -> Vec<String> {
    let all = records.list_workspaces().await.unwrap();
    all.iter().map(|one| one.name.as_str().to_owned()).collect()
}

#[tokio::test]
async fn should_open_everything_at_first_but_personal_and_what_is_created_there() {
    let (_folder, person, app) = records().await;
    let mine = person.list_workspaces().await.unwrap()[0].id;
    fill(&person, mine, 0xb3, "HOUSE").await;

    let access = person.read_ai_access().await.unwrap();

    let open = |workspace, project: Option<usize>| access.is_open(workspace, project.map(id));
    assert!(access.opens_new && open(id(ACME), None) && open(id(ACME), Some(OPEN)));
    assert!(!open(id(ACME), Some(CLOSED)) && !open(mine, None) && !open(mine, Some(0xb3)));
    assert_eq!(workspaces(&app).await, ["Acme"]);
    assert_eq!(app.whereabouts(id(0xb3)).await, Ok(None));
    assert_eq!(
        app.list_reminders(mine).await,
        Err(RecordError::WorkspaceNotFound)
    );

    // One project there is opened, and the rest of Personal stays closed.
    let opened = person.open_to_ai(vec![place(mine, Some(0xb3))], true);
    opened.await.unwrap();
    assert_eq!(workspaces(&app).await, ["Personal", "Acme"]);
    assert!(app.whereabouts(id(0xb3)).await.unwrap().is_some());
    assert_eq!(
        app.list_reminders(mine).await,
        Err(RecordError::WorkspaceNotFound)
    );
}

#[tokio::test]
async fn should_not_name_or_find_what_is_in_a_closed_project() {
    let (_folder, person, app) = records().await;
    let (acme, closed) = (id(ACME), Some(id(CLOSED)));

    for hidden in [CLOSED, CLOSED + 0x10, CLOSED + 0x20, CLOSED + 0x30] {
        assert!(person.whereabouts(id(hidden)).await.unwrap().is_some());
        assert_eq!(app.whereabouts(id(hidden)).await, Ok(None));
        assert!(app.look_up(acme, id(hidden)).await.is_err());
    }
    let key = TrackerKey::parse("SHUT").unwrap();
    assert_eq!(app.tickets_named(key, 1).await, Ok(vec![]));
    let words = || Line::parse("under").unwrap();
    for most in [1, 100] {
        let found = app.search(words(), most).await.unwrap();
        assert!(!found.is_empty(), "what is closed takes no room");
        assert!(
            (found.iter()).all(|one| one.at.project() == Some(id(OPEN))),
            "{found:?}"
        );
    }
    let found = app.search_in(acme, None, words(), 1).await.unwrap();
    assert!([&found.projects, &found.items].map(|one| one.is_cut) == [false; 2]);
    assert_eq!(found.items.records[0].project_id, Some(id(OPEN)));

    let projects = app.list_projects(acme).await.unwrap();
    assert!(projects.len() == 1 && projects[0].id == id(OPEN));
    let pins = app.list_pins(acme, None).await.unwrap();
    assert!(pins.len() == 1 && pins[0].project_id == Some(id(OPEN)));
    let recent = app.list_recent_items(acme, None, 1).await.unwrap();
    assert_eq!(recent[0].project_id, Some(id(OPEN)));

    let changes = app.list_activity(acme, None, 100).await.unwrap();
    assert!(
        !changes.is_empty() && (changes.iter()).all(|one| one.project_id != closed),
        "{changes:?}"
    );
    let hidden = person.list_activity(acme, closed, 1).await.unwrap()[0].id;
    assert_eq!(app.find_activity(hidden).await, Ok(None));
    let (read, undone) = (
        app.read_change(acme, hidden).await,
        app.undo_change(acme, hidden).await,
    );
    assert_eq!(read.err(), Some(RecordError::ChangeNotFound));
    assert_eq!(undone, Err(RecordError::ChangeNotFound));
}

/// Also by an id that the app still has from before.
#[tokio::test]
async fn should_read_and_change_nothing_in_a_closed_project() {
    let (_folder, person, app) = records().await;
    let (acme, closed) = (id(ACME), Some(id(CLOSED)));
    let document_id = id(CLOSED + 0x10);
    let before = person.list_activity(acme, closed, 100).await.unwrap();

    let refused = Some(RecordError::ProjectNotFound);
    assert_eq!(app.list_items(acme, closed).await.err(), refused);
    let read = app.read_item(acme, closed, document_id).await;
    assert_eq!(read.err(), refused);
    let changed = app.change_item(acme, closed, document_id, 1, document("New"));
    assert_eq!(changed.await.err(), refused);
    let created = app.create_item(acme, closed, id(1), None, document("New"));
    assert_eq!(created.await.err(), refused);
    let board = app.read_board(tracker(acme, CLOSED, CLOSED + 0x20)).await;
    assert_eq!(board.err(), refused);
    let renamed = app.change_project(acme, id(CLOSED), 1, details("New"), Colour::Red);
    assert_eq!(renamed.await.err(), refused);
    let again = app.create_project(acme, id(CLOSED), details("New"), Colour::Red, None);
    assert_eq!(again.await.err(), refused);
    assert_eq!(app.delete_project(acme, id(CLOSED), 1).await.err(), refused);

    // Neither out of it nor into it.
    let to = |project| Destination {
        workspace_id: acme,
        project_id: Some(id(project)),
        folder_id: None,
    };
    let out = app.move_elsewhere(acme, closed, document_id, to(OPEN));
    assert_eq!(out.await.err(), refused);
    let into = app.move_elsewhere(acme, Some(id(OPEN)), id(OPEN + 0x10), to(CLOSED));
    assert_eq!(into.await.err(), refused);
    assert_eq!(person.list_activity(acme, closed, 100).await, Ok(before));
}

#[tokio::test]
async fn should_let_the_person_alone_open_something() {
    let (_folder, person, app) = records().await;
    let places = vec![place(id(ACME), Some(CLOSED))];

    let opened = app.open_to_ai(places.clone(), true).await;
    assert_eq!(opened, Err(RecordError::ClosedToAi));
    assert_eq!(app.open_new_to_ai(true).await, Err(RecordError::ClosedToAi));
    let unknown = vec![places[0], place(id(ACME), Some(0xff))];
    let opened = person.open_to_ai(unknown, true).await;
    assert_eq!(opened, Err(RecordError::ProjectNotFound));
    let access = person.read_ai_access().await.unwrap();
    assert!(!access.is_open(id(ACME), Some(id(CLOSED))), "all or none");

    // It is none of the changes that are told or counted, and an app cannot take it back.
    let told = person.list_activity(id(ACME), None, 100).await.unwrap();
    person.open_to_ai(places, true).await.unwrap();
    let after = person.list_activity(id(ACME), None, 100).await.unwrap();
    assert_eq!(after, told);
    assert!(app.whereabouts(id(CLOSED)).await.unwrap().is_some());
}

/// With the projects that are created later closed, an app creates none, because it could not use it.
#[tokio::test]
async fn should_keep_new_projects_and_workspaces_closed_when_the_person_says_so() {
    let (_folder, person, app) = records().await;
    let create = async |records: &Records, last: usize, is_open| {
        let new = details("New");
        (records
            .create_project(id(ACME), id(last), new, Colour::Blue, is_open)
            .await)
            .err()
    };
    assert_eq!(create(&app, 1, None).await, None);
    person.open_new_to_ai(false).await.unwrap();

    assert_eq!(create(&app, 2, None).await, Some(RecordError::ClosedToAi));
    assert_eq!(create(&person, 3, None).await, None);
    assert_eq!(create(&person, 4, Some(true)).await, None);
    let name = Line::parse("Later").unwrap();
    person.create_workspace(id(5), name, None).await.unwrap();

    let access = person.read_ai_access().await.unwrap();
    let is_open = |project| access.is_open(id(ACME), Some(id(project)));
    assert_eq!([1, 3, 4].map(is_open), [true, false, true]);
    assert!(!access.is_open(id(5), None));
    assert_eq!(workspaces(&app).await, ["Acme"]);

    let all = access.places.iter().map(|place| PlaceToOpen {
        workspace_id: place.workspace_id,
        project_id: place.project_id,
    });
    person.open_to_ai(all.collect(), false).await.unwrap();
    assert!(workspaces(&app).await.is_empty());
    assert_eq!(
        app.list_projects(id(ACME)).await.err(),
        Some(RecordError::WorkspaceNotFound)
    );
}
