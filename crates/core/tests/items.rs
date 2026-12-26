//! The items of a project and of a workspace, kept in a real folder.

use std::fs;
use std::time::{Duration, SystemTime};

use rover_core::records::{
    Item, ItemDetails, ItemKind, ItemSummary, MOST_ITEMS, RecordError, Records,
};
use rover_core::values::{Id, Line};
use serde_json::{Value, from_value, json};

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn note(title: &str) -> ItemDetails {
    from_value(json!({"title": title, "content": {"kind": "note", "text": "One leader."}})).unwrap()
}

fn plan(title: &str) -> ItemDetails {
    from_value(
        json!({"title": title, "content": {"kind": "plan", "goal": "Under 400 ms", "approach": "",
        "decisions": [{"title": "Send receipts later", "why": "Nobody waits", "insteadOf": ""}],
        "steps": ["Keep the connection warm"], "openQuestions": ""}}),
    )
    .unwrap()
}

/// A folder with one workspace and one project in it.
async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name).await).unwrap();
    create_project(&records, PROJECT).await;
    (folder, records)
}

async fn create_project(records: &Records, project: usize) {
    let details = from_value(json!({"name": "Checkout speed", "description": ""})).unwrap();
    (records
        .create_project(id(WORKSPACE), id(project), details)
        .await)
        .unwrap();
}

async fn create(records: &Records, item: usize, details: ItemDetails) -> Item {
    (records
        .create_item(id(WORKSPACE), Some(id(PROJECT)), id(item), None, details)
        .await)
        .unwrap()
}

async fn list(records: &Records) -> Vec<ItemSummary> {
    (records.list_items(id(WORKSPACE), Some(id(PROJECT))).await).unwrap()
}

#[tokio::test]
async fn should_keep_plans_and_notes_for_the_next_launch() {
    let (folder, records) = records().await;
    assert_eq!(list(&records).await, []);
    let first = create(&records, 1, plan("Under 400 ms")).await;
    create(&records, 2, note("Raft in one page")).await;

    let records = Records::new(folder.path());

    let kinds: Vec<_> = (list(&records).await.into_iter())
        .map(|item| (item.id, item.kind, item.title.as_str().to_owned()))
        .collect();
    assert_eq!(
        kinds,
        [
            (id(1), ItemKind::Plan, "Under 400 ms".into()),
            (id(2), ItemKind::Note, "Raft in one page".into())
        ]
    );
    let read = records
        .read_item(id(WORKSPACE), Some(id(PROJECT)), id(1))
        .await;
    assert_eq!(read, Ok(first));
}

#[tokio::test]
async fn should_create_an_item_once_however_often_it_is_asked() {
    let (_folder, records) = records().await;
    let first = create(&records, 1, note("First")).await;

    let again = create(&records, 1, note("Second")).await;

    assert_eq!(again, first);
    assert_eq!(list(&records).await.len(), 1);
}

#[tokio::test]
async fn should_change_an_item_only_at_its_revision_and_within_its_kind() {
    let (_folder, records) = records().await;
    create(&records, 1, note("Before")).await;
    let change = |revision, details| {
        records.change_item(id(WORKSPACE), Some(id(PROJECT)), id(1), revision, details)
    };

    let changed = change(1, note("After")).await.unwrap();

    assert_eq!(changed.revision, 2);
    assert_eq!(changed.details, note("After"));
    assert_eq!(change(1, note("Late")).await, Err(RecordError::ItemChanged));
    assert_eq!(
        change(2, plan("After")).await,
        Err(RecordError::ItemOfOtherKind)
    );
    let read = records
        .read_item(id(WORKSPACE), Some(id(PROJECT)), id(1))
        .await;
    assert_eq!(read, Ok(changed));
}

#[tokio::test]
async fn should_link_two_items_both_ways_and_once_without_changing_either() {
    let (_folder, records) = records().await;
    for item in 1..=3 {
        create(&records, item, note("A note")).await;
    }
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let link = |one, other| records.link_items(workspace, project, id(one), id(other));
    link(1, 2).await.unwrap();
    link(2, 1).await.unwrap();
    link(3, 1).await.unwrap();

    let links = |items: Vec<ItemSummary>| -> Vec<_> {
        items.into_iter().map(|i| (i.revision, i.linked)).collect()
    };
    assert_eq!(
        links(list(&records).await),
        [(1, vec![id(2), id(3)]), (1, vec![id(1)]), (1, vec![id(1)])]
    );
    assert_eq!(link(1, 1).await, Err(RecordError::LinkToItself));
    assert_eq!(link(1, 9).await, Err(RecordError::ItemNotFound));

    // From the other end than the one it was made from.
    let unlink = |one, other| records.unlink_items(workspace, project, id(one), id(other));
    unlink(2, 1).await.unwrap();
    unlink(2, 1).await.unwrap();
    assert_eq!(
        links(list(&records).await),
        [(1, vec![id(3)]), (1, vec![]), (1, vec![id(1)])]
    );
}

#[tokio::test]
async fn should_delete_an_item_with_its_links_only_at_its_revision() {
    let (_folder, records) = records().await;
    create(&records, 1, note("Stays")).await;
    create(&records, 2, note("Goes")).await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    (records.link_items(workspace, project, id(1), id(2)).await).unwrap();
    let delete = |revision| records.delete_item(workspace, project, id(2), revision);

    assert_eq!(delete(2).await, Err(RecordError::ItemChanged));
    assert_eq!(delete(1).await, Ok(()));

    assert_eq!(delete(1).await, Err(RecordError::ItemNotFound));
    let left = list(&records).await;
    assert_eq!(left.len(), 1);
    assert_eq!(left[0].linked, []);
}

#[tokio::test]
async fn should_reach_an_item_only_through_its_own_workspace_and_project() {
    let (_folder, records) = records().await;
    let other = id(0xa2);
    (records
        .create_workspace(other, Line::parse("Personal").unwrap())
        .await)
        .unwrap();
    create_project(&records, 0xb2).await;
    create(&records, 1, note("Ours")).await;

    assert_eq!(
        records.list_items(other, Some(id(PROJECT))).await,
        Err(RecordError::ProjectNotFound)
    );
    assert_eq!(
        records.read_item(other, Some(id(PROJECT)), id(1)).await,
        Err(RecordError::ProjectNotFound)
    );
    assert_eq!(
        records
            .read_item(id(WORKSPACE), Some(id(0xb2)), id(1))
            .await,
        Err(RecordError::ItemNotFound)
    );
}

#[tokio::test]
async fn should_keep_the_notes_and_scratches_of_a_workspace_apart_from_every_project() {
    let (folder, records) = records().await;
    let other = id(0xa2);
    (records
        .create_workspace(other, Line::parse("Personal").unwrap())
        .await)
        .unwrap();
    let scratch: ItemDetails = from_value(
        json!({"title": "Ask Lina", "content": {"kind": "scratch", "text": "Ask Lina"}}),
    )
    .unwrap();
    let create = |project, item, details| {
        records.create_item(id(WORKSPACE), project, id(item), None, details)
    };
    let project = Some(id(PROJECT));

    let first = create(None, 1, scratch.clone()).await.unwrap();
    create(None, 2, note("Holidays")).await.unwrap();
    create(project, 3, note("Raft in one page")).await.unwrap();
    assert_eq!(
        create(None, 4, plan("Under 400 ms")).await,
        Err(RecordError::ItemElsewhere)
    );
    assert_eq!(
        create(project, 4, scratch).await,
        Err(RecordError::ItemElsewhere)
    );

    let records = Records::new(folder.path());
    let kinds: Vec<_> = (records
        .list_items(id(WORKSPACE), None)
        .await
        .unwrap()
        .iter())
    .map(|item| item.kind)
    .collect();
    assert_eq!(kinds, [ItemKind::Scratch, ItemKind::Note]);
    assert_eq!(first.project_id, None);
    assert_eq!(
        records.read_item(id(WORKSPACE), None, id(1)).await,
        Ok(first)
    );
    assert_eq!(list(&records).await.len(), 1);
    assert_eq!(records.list_items(other, None).await, Ok(vec![]));
}

#[tokio::test]
async fn should_delete_the_items_of_a_deleted_project_alone() {
    let (folder, records) = records().await;
    create(&records, 1, note("Goes")).await;
    create_project(&records, 0xb2).await;
    (records
        .create_item(id(WORKSPACE), Some(id(0xb2)), id(2), None, note("Stays"))
        .await)
        .unwrap();

    (records.delete_project(id(WORKSPACE), id(PROJECT), 1).await).unwrap();

    let files: Vec<_> = fs::read_dir(folder.path().join("items"))
        .unwrap()
        .map(|entry| entry.unwrap().file_name().into_string().unwrap())
        .collect();
    assert_eq!(files, [format!("{}.json", id(0xb2))]);
}

#[tokio::test]
async fn should_refuse_one_item_too_many() {
    let (folder, records) = records().await;
    create(&records, 1, note("One")).await;
    let path = folder.path().join(format!("items/{}.json", id(PROJECT)));
    let mut file: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    let one = file["items"][0].clone();
    file["items"] = (0..MOST_ITEMS)
        .map(|number| {
            let mut item = one.clone();
            item["id"] = json!(id(0x1000 + number));
            item
        })
        .collect();
    fs::write(&path, file.to_string()).unwrap();

    let refused = records
        .create_item(
            id(WORKSPACE),
            Some(id(PROJECT)),
            id(2),
            None,
            note("One more"),
        )
        .await;

    assert_eq!(refused, Err(RecordError::TooManyItems));
}

#[tokio::test]
async fn should_never_write_over_items_it_cannot_read_nor_lose_the_projects_for_them() {
    let (folder, records) = records().await;
    create(&records, 1, note("One")).await;
    let path = folder.path().join(format!("items/{}.json", id(PROJECT)));
    for (text, is_newer) in [
        ("{\"version\": 1, \"items\": [", false),
        (
            "{\"version\": 1, \"items\": [], \"links\": [], \"more\": 1}",
            false,
        ),
        ("{\"version\": 4}", true),
    ] {
        fs::write(&path, text).unwrap();

        let refused = records
            .create_item(id(WORKSPACE), Some(id(PROJECT)), id(2), None, note("Two"))
            .await
            .unwrap_err();

        match refused {
            RecordError::NewerVersion => assert!(is_newer, "{text}"),
            RecordError::ItemsDamaged(_) => assert!(!is_newer, "{text}"),
            other => panic!("{text}: {other:?}"),
        }
        assert_eq!(fs::read_to_string(&path).unwrap(), text);
        assert_eq!(records.list_projects(id(WORKSPACE)).await.unwrap().len(), 1);
    }
}

#[tokio::test]
async fn should_tell_when_any_project_of_the_workspace_was_last_saved() {
    let (folder, records) = records().await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let name = Line::parse("Personal").unwrap();
    (records.create_workspace(id(0xa2), name).await).unwrap();
    let saved = async |workspace| {
        let again = Records::new(folder.path());
        again.last_saved(workspace).await.unwrap().at
    };
    assert_eq!(saved(workspace).await, None);
    create(&records, 1, note("Raft in one page")).await;
    create(&records, 2, note("Leases")).await;
    let own = folder
        .path()
        .join(format!("items/workspace-{workspace}.json"));
    (records
        .create_item(
            workspace,
            None,
            id(3),
            None,
            note("Of the workspace itself"),
        )
        .await)
        .unwrap();

    // Every file is made old before each step, so that only the step can have made one new.
    let of_project = folder.path().join(format!("items/{}.json", id(PROJECT)));
    let old = SystemTime::UNIX_EPOCH + Duration::from_secs(1_000_000_000);
    let make_old = || {
        for path in [&own, &of_project] {
            let file = fs::File::options().write(true).open(path).unwrap();
            file.set_modified(old).unwrap();
        }
    };
    make_old();
    assert_eq!(saved(workspace).await, Some(old.into()));

    (records.link_items(workspace, project, id(1), id(2)).await).unwrap();
    assert!(saved(workspace).await.unwrap() > old);

    make_old();
    (records.delete_item(workspace, project, id(1), 1).await).unwrap();
    assert!(saved(workspace).await.unwrap() > old);

    make_old();
    (records.delete_item(workspace, None, id(3), 1).await).unwrap();
    assert!(saved(workspace).await.unwrap() > old);

    assert_eq!(saved(id(0xa2)).await, None);
    assert_eq!(
        records.last_saved(id(0xa3)).await,
        Err(RecordError::WorkspaceNotFound)
    );
}

#[tokio::test]
async fn should_name_the_scratches_that_had_the_first_line_of_their_text_and_leave_the_text() {
    let (folder, records) = records().await;
    let workspace = id(WORKSPACE);
    let scratch = |title: &str, text: &str| -> ItemDetails {
        from_value(json!({"title": title, "content": {"kind": "scratch", "text": text}})).unwrap()
    };
    let hello = "## Hello\n\nAsk Lina";
    for (item, details) in [
        (1, scratch("## Hello", hello)),
        (2, note("Holidays")),
        (3, scratch("Milk", "Milk")),
    ] {
        (records
            .create_item(workspace, None, id(item), None, details)
            .await)
            .unwrap();
    }
    let path = folder
        .path()
        .join(format!("items/workspace-{workspace}.json"));
    let mut file: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    file["version"] = json!(1);
    fs::write(&path, file.to_string()).unwrap();
    let titles = async || {
        let items = records.list_items(workspace, None).await.unwrap();
        let titles = items.iter().map(|item| item.title.as_str().to_owned());
        titles.collect::<Vec<_>>()
    };

    assert_eq!(titles().await, ["scratch1", "Holidays", "scratch2"]);
    let first = (records.read_item(workspace, None, id(1)).await).unwrap();
    assert_eq!(first.details, scratch("scratch1", hello));

    // Once a write kept the names, they are the person's to change, also to the first line of the text.
    (records.delete_item(workspace, None, id(2), 1).await).unwrap();
    let named = scratch("Milk", "Milk");
    (records.change_item(workspace, None, id(3), 1, named).await).unwrap();
    assert_eq!(titles().await, ["scratch1", "Milk"]);
}
