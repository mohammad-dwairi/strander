//! What is pinned to the home pages, kept in a real folder.

use serde_json::{from_value, json, to_value};
use strander_core::foundation::values::{Id, Line};
use strander_core::records::{
    AppName, Colour, MOST_PINS, PinPage, PinnedKind, RecordError, Records, TrackerAt, TrackerKey,
};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const TRACKER: usize = 0xc1;

/// A project with a tracker and `count` documents, from 1 on.
async fn records(count: usize) -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let (workspace, project) = (id(WORKSPACE), id(PROJECT));
    let name = Line::parse("Acme").unwrap();
    records
        .create_workspace(workspace, name, None)
        .await
        .unwrap();
    let details =
        from_value(json!({"name": "Checkout", "description": "", "instructions": ""})).unwrap();
    (records
        .create_project(workspace, project, details, Colour::Blue, None)
        .await)
        .unwrap();
    let at = TrackerAt {
        workspace_id: workspace,
        project_id: project,
        id: id(TRACKER),
    };
    let details = from_value(json!({"name": "Bugs", "usesSprints": false})).unwrap();
    let key = TrackerKey::parse("PAY").unwrap();
    records.create_tracker(at, key, details).await.unwrap();
    for one in 1..=count {
        document(&records, Some(project), one).await;
    }
    (folder, records)
}

async fn document(records: &Records, project: Option<Id>, one: usize) {
    let details = json!({"title": format!("Document {one}"), "content": {"kind": "document", "text": "", "screens": "headings"}});
    let details = from_value(details).unwrap();
    (records
        .create_item(id(WORKSPACE), project, id(one), None, details)
        .await)
        .unwrap();
}

async fn pinned(records: &Records, project: Option<Id>) -> Vec<Id> {
    let pins = records.list_pins(id(WORKSPACE), project).await.unwrap();
    pins.iter().map(|pin| pin.id).collect()
}

#[tokio::test]
async fn should_pin_to_each_home_page_by_itself_in_the_order_of_the_pins() {
    let (folder, records) = records(2).await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let set = async |one: usize, page: PinPage, is_pinned: bool| {
        (records.set_pin(workspace, project, id(one), page, is_pinned)).await
    };
    set(2, PinPage::Project, true).await.unwrap();
    set(TRACKER, PinPage::Project, true).await.unwrap();
    set(1, PinPage::Project, true).await.unwrap();
    set(TRACKER, PinPage::Home, true).await.unwrap();
    assert_eq!(set(2, PinPage::Project, true).await, Ok(()), "it stays so");

    let records = Records::new(folder.path());
    assert_eq!(pinned(&records, project).await, [id(2), id(TRACKER), id(1)]);
    let home = records.list_pins(workspace, None).await.unwrap();
    assert_eq!(home.len(), 1);
    assert_eq!(
        (home[0].project_id, home[0].kind, home[0].title.as_str()),
        (project, PinnedKind::Tracker, "Bugs")
    );

    set(2, PinPage::Project, false).await.unwrap();
    assert_eq!(set(2, PinPage::Project, false).await, Ok(()));
    assert_eq!(set(99, PinPage::Home, false).await, Ok(()));
    assert_eq!(pinned(&records, project).await, [id(TRACKER), id(1)]);
}

#[tokio::test]
async fn should_go_with_what_is_deleted() {
    let (_folder, records) = records(1).await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    document(&records, None, 7).await;
    for (project, one) in [(project, 1), (project, TRACKER), (None, 7)] {
        (records
            .set_pin(workspace, project, id(one), PinPage::Home, true)
            .await)
            .unwrap();
    }
    records
        .delete_item(workspace, None, id(7), 1)
        .await
        .unwrap();
    assert_eq!(pinned(&records, None).await, [id(1), id(TRACKER)]);

    (records.delete_project(workspace, id(PROJECT), 1).await).unwrap();

    assert_eq!(pinned(&records, None).await, []);
}

#[tokio::test]
async fn should_refuse_what_is_not_there_and_more_than_a_page_shows() {
    let (_folder, records) = records(MOST_PINS + 1).await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let set = async |project: Option<Id>, one: usize, page: PinPage| {
        (records.set_pin(workspace, project, id(one), page, true)).await
    };
    let gone = Err(RecordError::ItemNotFound);
    assert_eq!(set(project, 99, PinPage::Home).await, gone);
    assert_eq!(set(None, 1, PinPage::Home).await, gone, "it is elsewhere");
    document(&records, None, 98).await;
    assert_eq!(
        set(None, 98, PinPage::Project).await,
        Err(RecordError::ProjectNotFound)
    );
    for one in 1..=MOST_PINS {
        set(project, one, PinPage::Project).await.unwrap();
    }

    assert_eq!(
        set(project, MOST_PINS + 1, PinPage::Project).await,
        Err(RecordError::TooManyPins)
    );
    assert_eq!(set(project, MOST_PINS + 1, PinPage::Home).await, Ok(()));
}

#[tokio::test]
async fn should_take_back_a_pin_of_an_app_and_keep_that_of_the_person() {
    let (_folder, person) = records(2).await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let app = person.for_app(AppName::parse("Claude Code").unwrap());
    let home = PinPage::Home;
    (app.set_pin(workspace, project, id(1), home, true).await).unwrap();
    (person.set_pin(workspace, project, id(2), home, true).await).unwrap();

    let all = person.list_activity(workspace, None, 10).await.unwrap();
    let pin = &all[0];
    assert_eq!(
        to_value(&pin.did).unwrap(),
        json!({"do": "pin", "page": "home"})
    );
    person.undo_change(workspace, pin.id).await.unwrap();

    assert_eq!(pinned(&person, None).await, [id(2)]);
}
