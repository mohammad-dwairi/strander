//! The items of a project and of a workspace, kept in a real folder.

use std::fs;
use std::time::{Duration, SystemTime};

use rover_core::records::{
    Item, ItemDetails, ItemKind, ItemSummary, MOST_ITEMS, RecordError, Records,
};
use rover_core::values::{Id, Line};
use serde_json::{Value, from_slice, from_value, json};

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn document(title: &str) -> ItemDetails {
    from_value(json!({"title": title, "content": {"kind": "document", "text": "One leader."}}))
        .unwrap()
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
async fn should_keep_plans_and_documents_for_the_next_launch() {
    let (folder, records) = records().await;
    assert_eq!(list(&records).await, []);
    let first = create(&records, 1, plan("Under 400 ms")).await;
    create(&records, 2, document("Raft in one page")).await;

    let records = Records::new(folder.path());

    let kinds: Vec<_> = (list(&records).await.into_iter())
        .map(|item| (item.id, item.kind, item.title.as_str().to_owned()))
        .collect();
    assert_eq!(
        kinds,
        [
            (id(1), ItemKind::Plan, "Under 400 ms".into()),
            (id(2), ItemKind::Document, "Raft in one page".into())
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
    let first = create(&records, 1, document("First")).await;

    let again = create(&records, 1, document("Second")).await;

    assert_eq!(again, first);
    assert_eq!(list(&records).await.len(), 1);
}

#[tokio::test]
async fn should_change_an_item_only_at_its_revision_and_within_its_kind() {
    let (_folder, records) = records().await;
    create(&records, 1, document("Before")).await;
    let change = |revision, details| {
        records.change_item(id(WORKSPACE), Some(id(PROJECT)), id(1), revision, details)
    };

    let changed = change(1, document("After")).await.unwrap();

    assert_eq!(changed.revision, 2);
    assert_eq!(changed.details, document("After"));
    assert_eq!(
        change(1, document("Late")).await,
        Err(RecordError::ItemChanged)
    );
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
        create(&records, item, document("A document")).await;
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
    create(&records, 1, document("Stays")).await;
    create(&records, 2, document("Goes")).await;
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
    create(&records, 1, document("Ours")).await;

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
async fn should_keep_the_documents_and_scratches_of_a_workspace_apart_from_every_project() {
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
    create(None, 2, document("Holidays")).await.unwrap();
    create(None, 5, plan("Learn Raft")).await.unwrap();
    create(project, 3, document("Raft in one page"))
        .await
        .unwrap();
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
    assert_eq!(
        kinds,
        [ItemKind::Scratch, ItemKind::Document, ItemKind::Plan]
    );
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
    create(&records, 1, document("Goes")).await;
    create_project(&records, 0xb2).await;
    (records
        .create_item(
            id(WORKSPACE),
            Some(id(0xb2)),
            id(2),
            None,
            document("Stays"),
        )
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
    create(&records, 1, document("One")).await;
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
            document("One more"),
        )
        .await;

    assert_eq!(refused, Err(RecordError::TooManyItems));
}

#[tokio::test]
async fn should_never_write_over_items_it_cannot_read_nor_lose_the_projects_for_them() {
    let (folder, records) = records().await;
    create(&records, 1, document("One")).await;
    let path = folder.path().join(format!("items/{}.json", id(PROJECT)));
    for (text, is_newer) in [
        ("{\"version\": 1, \"items\": [", false),
        (
            "{\"version\": 1, \"items\": [], \"links\": [], \"more\": 1}",
            false,
        ),
        ("{\"version\": 5}", true),
    ] {
        fs::write(&path, text).unwrap();

        let refused = records
            .create_item(
                id(WORKSPACE),
                Some(id(PROJECT)),
                id(2),
                None,
                document("Two"),
            )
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
async fn should_read_a_note_of_an_older_file_as_a_document_and_keep_all_else_of_it() {
    for (project, older) in [(Some(id(PROJECT)), 3), (None, 4)] {
        let (folder, records) = records().await;
        let workspace = id(WORKSPACE);
        for (item, title) in [(1, "Zebra"), (2, "Ant")] {
            (records
                .create_item(workspace, project, id(item), None, document(title))
                .await)
                .unwrap();
        }
        (records.link_items(workspace, project, id(1), id(2)).await).unwrap();
        let changed = document("Zebra crossing");
        (records
            .change_item(workspace, project, id(1), 1, changed)
            .await)
            .unwrap();
        let before = records.list_items(workspace, project).await.unwrap();
        let whole = (records.read_item(workspace, project, id(1)).await).unwrap();
        let name = match project {
            Some(project) => format!("items/{project}.json"),
            None => format!("items/workspace-{workspace}.json"),
        };
        let path = folder.path().join(name);
        let read = || from_slice::<Value>(&fs::read(&path).unwrap()).unwrap();
        let mut file = read();
        file["version"] = json!(older);
        for item in file["items"].as_array_mut().unwrap() {
            item["details"]["content"]["kind"] = json!("note");
        }
        let written = file.to_string();
        fs::write(&path, &written).unwrap();

        // The order is the person's own, and not that of the names.
        assert_eq!(
            records.list_items(workspace, project).await.unwrap(),
            before
        );
        assert_eq!(
            (records.read_item(workspace, project, id(1)).await).unwrap(),
            whole
        );
        assert_eq!(fs::read_to_string(&path).unwrap(), written);

        (records.unlink_items(workspace, project, id(1), id(2)).await).unwrap();
        let kept = read();
        assert_eq!(kept["version"], json!(older + 1));
        for item in kept["items"].as_array().unwrap() {
            assert_eq!(item["details"]["content"]["kind"], "document");
        }

        // A file of today has no note.
        file["version"] = json!(older + 1);
        fs::write(&path, file.to_string()).unwrap();
        let refused = records.list_items(workspace, project).await;
        assert!(matches!(refused, Err(RecordError::ItemsDamaged(_))));
    }
}

#[tokio::test]
async fn should_list_the_items_that_changed_last_wherever_they_are() {
    let (_folder, records) = records().await;
    create_project(&records, 0xb2).await;
    let (one, other) = (Some(id(PROJECT)), Some(id(0xb2)));
    let workspace = id(WORKSPACE);
    for (project, item) in [(one, 1), (other, 2), (None, 3), (one, 4)] {
        let details = document(&format!("Document {item}"));
        (records
            .create_item(workspace, project, id(item), None, details)
            .await)
            .unwrap();
    }
    let recent = async |most| {
        let items = records.list_recent_items(workspace, most).await.unwrap();
        (items.into_iter())
            .map(|recent| (recent.project_id, recent.item.id))
            .collect::<Vec<_>>()
    };

    let all = [(one, 4), (None, 3), (other, 2), (one, 1)].map(|(at, item)| (at, id(item)));
    assert_eq!(recent(9).await, all);
    assert_eq!(recent(2).await, all[..2]);
    assert_eq!(recent(0).await, []);

    let changed = document("Document 1, again");
    (records.change_item(workspace, one, id(1), 1, changed).await).unwrap();
    assert_eq!(recent(1).await, [(one, id(1))]);
    assert_eq!(
        records.list_recent_items(id(0xa9), 9).await,
        Err(RecordError::WorkspaceNotFound)
    );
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
    create(&records, 1, document("Raft in one page")).await;
    create(&records, 2, document("Leases")).await;
    let own = folder
        .path()
        .join(format!("items/workspace-{workspace}.json"));
    (records
        .create_item(
            workspace,
            None,
            id(3),
            None,
            document("Of the workspace itself"),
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
        (2, document("Holidays")),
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
