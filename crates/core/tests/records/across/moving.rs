//! Items and folders that go from one place to another, kept in a real folder.

use serde_json::{from_value, json, to_value};
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{
    AppName, Colour, Destination, ItemDetails, MOST_ITEMS, PinPage, RecordError, Records,
    TicketSpot, TrackerAt, TrackerKey,
};

use crate::support::id;

const ACME: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn line(text: &str) -> Line<80> {
    Line::parse(text).unwrap()
}

fn written(kind: &str, title: &str) -> ItemDetails {
    let mut content = json!({"kind": kind, "text": "What it says"});
    match kind {
        "document" => content["screens"] = "headings".into(),
        "tour" => content["steps"] = json!([]),
        _ => {}
    }
    from_value(json!({"title": title, "content": content})).unwrap()
}

/// Personal, and the workspace Acme with one project.
async fn records() -> (tempfile::TempDir, Records, Id) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    (records.create_workspace(id(ACME), line("Acme"), None).await).unwrap();
    let details =
        from_value(json!({"name": "Checkout", "description": "", "instructions": ""})).unwrap();
    (records
        .create_project(id(ACME), id(PROJECT), details, Colour::Blue, None)
        .await)
        .unwrap();
    let personal = records.list_workspaces().await.unwrap()[0].id;
    (folder, records, personal)
}

fn into(workspace_id: Id, project: Option<usize>, folder: Option<usize>) -> Destination {
    Destination {
        workspace_id,
        project_id: project.map(id),
        folder_id: folder.map(id),
    }
}

async fn titles(records: &Records, workspace: Id, project: Option<Id>) -> Vec<String> {
    let mut items = records.list_items(workspace, project).await.unwrap();
    items.sort_by_key(|item| item.place);
    let titles = items.iter().map(|item| item.title.as_str().to_owned());
    titles.collect()
}

#[tokio::test]
async fn should_move_an_item_to_another_workspace_as_it_is() {
    let (_folder, records, mine) = records().await;
    (records
        .create_folder(id(ACME), None, id(1), None, line("Handbook"))
        .await)
        .unwrap();
    let there = records.create_item(
        id(ACME),
        None,
        id(10),
        Some(id(1)),
        written("document", "A"),
    );
    there.await.unwrap();
    let made = records.create_item(
        mine,
        None,
        id(11),
        None,
        written("document", "How I review"),
    );
    let made = made.await.unwrap();
    let stays = records.create_item(mine, None, id(12), None, written("document", "Mine"));
    stays.await.unwrap();
    records
        .link_items(mine, None, id(11), id(12))
        .await
        .unwrap();
    for item in [11, 12] {
        let pin = records.set_pin(mine, None, id(item), PinPage::Home, true);
        pin.await.unwrap();
    }

    let moved = records.move_elsewhere(mine, None, id(11), into(id(ACME), None, Some(1)));
    moved.await.unwrap();

    let read = records.read_item(id(ACME), None, id(11)).await.unwrap();
    assert_eq!(read.folder_id, Some(id(1)));
    assert_eq!(
        (read.revision, &read.details),
        (made.revision, &made.details)
    );
    assert_eq!(read.updated_at, made.updated_at);
    assert_eq!(
        titles(&records, id(ACME), None).await,
        ["A", "How I review"]
    );
    assert_eq!(titles(&records, mine, None).await, ["Mine"]);
    let left = records.list_items(mine, None).await.unwrap();
    assert!(left[0].linked.is_empty());
    let pins = async |of| records.list_pins(of, None).await.unwrap().len();
    assert_eq!((pins(mine).await, pins(id(ACME)).await), (1, 0));
}

/// Whoever has the old place alone is told nothing of what it says any more.
#[tokio::test]
async fn should_take_what_was_done_to_an_item_along() {
    let (_folder, records, mine) = records().await;
    let project = Some(id(PROJECT));
    let app = records.for_app(AppName::parse("Claude Code").unwrap());
    let made = app.create_item(id(ACME), project, id(11), None, written("document", "Pay"));
    made.await.unwrap();
    let before = records.list_activity(id(ACME), None, 9).await.unwrap();

    let moved = records.move_elsewhere(id(ACME), project, id(11), into(mine, None, None));
    moved.await.unwrap();

    let there = async |workspace| records.list_activity(workspace, None, 9).await.unwrap();
    assert!(there(id(ACME)).await.iter().all(|one| one.app.is_none()));
    let of_mine = there(mine).await;
    assert_eq!(of_mine.len(), 1);
    assert_eq!((of_mine[0].id, of_mine[0].project_id), (before[0].id, None));
    assert_eq!(
        records.undo_change(id(ACME), before[0].id).await,
        Err(RecordError::ChangeNotFound)
    );
    assert_eq!(
        records.undo_change(mine, before[0].id).await,
        Err(RecordError::ChangedSince),
        "the person did something with it since"
    );
}

#[tokio::test]
async fn should_move_a_folder_with_all_that_is_in_it() {
    let (_folder, records, mine) = records().await;
    let project = Some(id(PROJECT));
    let folder = async |folder: usize, parent: Option<usize>, name: &str| {
        let made = records.create_folder(mine, None, id(folder), parent.map(id), line(name));
        made.await.unwrap()
    };
    folder(1, None, "House").await;
    folder(2, Some(1), "Papers").await;
    folder(3, None, "Learning").await;
    for (item, parent) in [(11, 2), (12, 1), (13, 3)] {
        let made = written("document", &format!("Number {item}"));
        let made = records.create_item(mine, None, id(item), Some(id(parent)), made);
        made.await.unwrap();
    }
    records
        .link_items(mine, None, id(11), id(12))
        .await
        .unwrap();
    records
        .link_items(mine, None, id(11), id(13))
        .await
        .unwrap();

    let moved = records.move_elsewhere(mine, None, id(1), into(id(ACME), Some(PROJECT), None));
    moved.await.unwrap();

    let folders = records.list_folders(id(ACME), project).await.unwrap();
    let parents: Vec<_> = folders.iter().map(|one| (one.id, one.parent_id)).collect();
    assert_eq!(parents, [(id(1), None), (id(2), Some(id(1)))]);
    let items = records.list_items(id(ACME), project).await.unwrap();
    let kept: Vec<_> = (items.iter())
        .map(|one| (one.id, one.folder_id, one.linked.clone()))
        .collect();
    assert_eq!(
        kept,
        [
            (id(11), Some(id(2)), vec![id(12)]),
            (id(12), Some(id(1)), vec![id(11)])
        ]
    );
    assert_eq!(records.list_folders(mine, None).await.unwrap().len(), 1);
    assert_eq!(titles(&records, mine, None).await, ["Number 13"]);
}

/// Within a workspace a pin on Home stays, and what a ticket of the project is linked to does not.
#[tokio::test]
async fn should_move_an_item_to_another_project_of_its_workspace() {
    let (_folder, records, _) = records().await;
    let project = Some(id(PROJECT));
    let made = records.create_item(id(ACME), project, id(11), None, written("document", "Pay"));
    made.await.unwrap();
    for page in [PinPage::Home, PinPage::Project] {
        let pin = records.set_pin(id(ACME), project, id(11), page, true);
        pin.await.unwrap();
    }
    let at = TrackerAt {
        workspace_id: id(ACME),
        project_id: id(PROJECT),
        id: id(0xc1),
    };
    let about = from_value(json!({"name": "Work", "usesSprints": false})).unwrap();
    let tracker = records.create_tracker(at, TrackerKey::parse("PAY").unwrap(), about);
    tracker.await.unwrap();
    let ticket = from_value(json!({"kind": "task", "title": "Pay", "partOf": null})).unwrap();
    let ticket = records.create_ticket(at, id(21), ticket, vec![], TicketSpot { before_id: None });
    ticket.await.unwrap();
    records.link_ticket(at, id(21), id(11), true).await.unwrap();

    let moved = records.move_elsewhere(id(ACME), project, id(11), into(id(ACME), None, None));
    moved.await.unwrap();

    let ticket = to_value(records.read_ticket(at, id(21)).await.unwrap()).unwrap();
    assert_eq!(ticket["linked"], json!([]));
    let pins = async |of| records.list_pins(id(ACME), of).await.unwrap().len();
    assert_eq!((pins(None).await, pins(project).await), (1, 0));
}

#[tokio::test]
async fn should_refuse_a_move_that_cannot_be_and_change_nothing() {
    let (_folder, records, mine) = records().await;
    let project = Some(id(PROJECT));
    let make = async |workspace, project, item: usize, kind: &str| {
        let made = records.create_item(workspace, project, id(item), None, written(kind, "One"));
        made.await.unwrap();
    };
    make(mine, None, 11, "scratch").await;
    make(mine, None, 12, "document").await;
    (records
        .create_folder(mine, None, id(1), None, line("Papers"))
        .await)
        .unwrap();
    (records
        .create_folder(id(ACME), None, id(2), None, line("papers"))
        .await)
        .unwrap();
    // A tour stays in a project, also when the folder that it is in moves.
    (records
        .create_folder(id(ACME), project, id(3), None, line("Tours"))
        .await)
        .unwrap();
    let tour = records.create_item(
        id(ACME),
        project,
        id(13),
        Some(id(3)),
        written("tour", "One"),
    );
    tour.await.unwrap();
    for moved in [3, 13] {
        let moved = records.move_elsewhere(id(ACME), project, id(moved), into(mine, None, None));
        assert_eq!(moved.await, Err(RecordError::TourWithoutProject));
    }
    let refused = async |item: usize, to| {
        let moved = records.move_elsewhere(mine, None, id(item), to).await;
        moved.unwrap_err()
    };

    let acme = into(id(ACME), None, None);
    assert_eq!(refused(11, acme).await, RecordError::ItemElsewhere);
    assert_eq!(
        refused(12, into(mine, None, None)).await,
        RecordError::AlreadyThere
    );
    assert_eq!(refused(1, acme).await, RecordError::FolderNameTaken);
    assert_eq!(refused(99, acme).await, RecordError::ItemNotFound);
    assert_eq!(refused(2, acme).await, RecordError::ItemNotFound);
    let gone = into(id(0xa9), None, None);
    assert_eq!(refused(12, gone).await, RecordError::WorkspaceNotFound);
    // A project and a folder count only in the workspace that they are in.
    let crossed = into(mine, Some(PROJECT), None);
    assert_eq!(refused(12, crossed).await, RecordError::ProjectNotFound);
    let crossed = into(id(ACME), Some(PROJECT), Some(2));
    assert_eq!(refused(12, crossed).await, RecordError::FolderNotFound);
    // The tour is one of them.
    for item in 101..100 + MOST_ITEMS {
        make(id(ACME), project, item, "document").await;
    }
    let full = into(id(ACME), Some(PROJECT), None);
    assert_eq!(refused(12, full).await, RecordError::TooManyItems);
    assert_eq!(records.list_items(mine, None).await.unwrap().len(), 2);
}
