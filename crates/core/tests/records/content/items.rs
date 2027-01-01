//! The items of a project and of a workspace, kept in a real folder.

use serde_json::{from_value, json};
use strander_core::foundation::values::Line;
use strander_core::records::{
    AppName, Colour, Item, ItemDetails, ItemKind, ItemSummary, MOST_ITEMS, RecordError, Records,
};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn document(title: &str) -> ItemDetails {
    from_value(json!({"title": title, "content": {"kind": "document", "text": "One leader.", "screens": "headings"}}))
        .unwrap()
}

fn page(title: &str) -> ItemDetails {
    from_value(
        json!({"title": title, "content": {"kind": "page", "html": "<h1>Under 400 ms</h1>"}}),
    )
    .unwrap()
}

fn tour(title: &str) -> ItemDetails {
    from_value(
        json!({"title": title, "content": {"kind": "tour", "text": "One press on Pay.", "steps": [
            {"title": "One button", "text": "It gets busy.", "code": {"file": "shop/src/basket.ts",
             "lines": {"from": 7, "to": 9}, "commit": null}}
        ]}}),
    )
    .unwrap()
}

/// A folder with one workspace and one project in it.
async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name, None).await).unwrap();
    create_project(&records, PROJECT).await;
    (folder, records)
}

async fn create_project(records: &Records, project: usize) {
    let details =
        from_value(json!({"name": "Checkout speed", "description": "", "instructions": ""}))
            .unwrap();
    (records
        .create_project(id(WORKSPACE), id(project), details, Colour::Blue, None)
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
async fn should_keep_pages_and_documents_for_the_next_launch() {
    let (folder, records) = records().await;
    assert_eq!(list(&records).await, []);
    let first = create(&records, 1, page("Under 400 ms")).await;
    create(&records, 2, document("Raft in one page")).await;

    let records = Records::new(folder.path());

    let kinds: Vec<_> = (list(&records).await.into_iter())
        .map(|item| (item.id, item.kind, item.title.as_str().to_owned()))
        .collect();
    assert_eq!(
        kinds,
        [
            (id(1), ItemKind::Page, "Under 400 ms".into()),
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
        change(2, page("After")).await,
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
        .create_workspace(other, Line::parse("Personal").unwrap(), None)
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
    // An id is that of one item, wherever it is.
    assert_eq!(
        records
            .create_item(id(WORKSPACE), None, id(1), None, document("Mine"))
            .await,
        Err(RecordError::ItemNotFound)
    );
}

#[tokio::test]
async fn should_keep_the_documents_and_scratches_of_personal_apart_from_every_project() {
    let (folder, records) = records().await;
    let other = id(WORKSPACE);
    let mine = records.list_workspaces().await.unwrap()[0].id;
    let about =
        from_value(json!({"name": "House", "description": "", "instructions": ""})).unwrap();
    (records
        .create_project(mine, id(0xb2), about, Colour::Blue, None)
        .await)
        .unwrap();
    let scratch: ItemDetails = from_value(
        json!({"title": "Ask Lina", "content": {"kind": "scratch", "text": "Ask Lina"}}),
    )
    .unwrap();
    let create =
        |project, item, details| records.create_item(mine, project, id(item), None, details);
    let project = Some(id(0xb2));

    let first = create(None, 1, scratch.clone()).await.unwrap();
    create(None, 2, document("Holidays")).await.unwrap();
    create(None, 5, page("Learn Raft")).await.unwrap();
    create(project, 3, document("Raft in one page"))
        .await
        .unwrap();
    assert_eq!(
        create(project, 4, scratch.clone()).await,
        Err(RecordError::ItemElsewhere)
    );

    // Only a project has code to walk through.
    assert_eq!(
        create(None, 4, tour("How checkout works")).await,
        Err(RecordError::TourWithoutProject)
    );
    create(project, 6, tour("How checkout works"))
        .await
        .unwrap();

    let elsewhere = records.create_item(other, None, id(4), None, scratch);
    assert_eq!(elsewhere.await, Err(RecordError::ItemElsewhere));

    let records = Records::new(folder.path());
    let kinds: Vec<_> = (records.list_items(mine, None).await.unwrap().iter())
        .map(|item| item.kind)
        .collect();
    assert_eq!(
        kinds,
        [ItemKind::Scratch, ItemKind::Document, ItemKind::Page]
    );
    assert_eq!(first.project_id, None);
    assert_eq!(records.read_item(mine, None, id(1)).await, Ok(first));
    assert_eq!(records.list_items(mine, project).await.unwrap().len(), 2);
    assert_eq!(records.list_items(other, None).await, Ok(vec![]));
}

#[tokio::test]
async fn should_delete_the_items_of_a_deleted_project_alone() {
    let (_folder, records) = records().await;
    let (workspace, one, other) = (id(WORKSPACE), Some(id(PROJECT)), Some(id(0xb2)));
    create_project(&records, 0xb2).await;
    let folder_name = Line::parse("Payments").unwrap();
    (records
        .create_folder(workspace, one, id(0xf1), None, folder_name)
        .await)
        .unwrap();
    for (project, item, folder) in [(one, 1, Some(id(0xf1))), (one, 2, None), (other, 3, None)] {
        (records
            .create_item(workspace, project, id(item), folder, document("One"))
            .await)
            .unwrap();
    }
    (records.link_items(workspace, one, id(1), id(2)).await).unwrap();

    (records.delete_project(workspace, id(PROJECT), 1).await).unwrap();

    assert_eq!(
        records.list_items(workspace, one).await,
        Err(RecordError::ProjectNotFound)
    );
    let left = records.list_recent_items(workspace, None, 9).await.unwrap();
    assert_eq!(left.len(), 1);
    assert_eq!(left[0].item.id, id(3));
}

#[tokio::test]
async fn should_refuse_one_item_too_many() {
    let (_folder, records) = records().await;
    for number in 0..MOST_ITEMS {
        create(&records, 0x1000 + number, document("One")).await;
    }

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
        let items = records
            .list_recent_items(workspace, None, most)
            .await
            .unwrap();
        (items.into_iter())
            .map(|recent| (recent.project_id, recent.item.id))
            .collect::<Vec<_>>()
    };

    let all = [(one, 4), (None, 3), (other, 2), (one, 1)].map(|(at, item)| (at, id(item)));
    assert_eq!(recent(9).await, all);
    assert_eq!(recent(2).await, all[..2]);
    assert_eq!(recent(0).await, []);
    let of_one = (records.list_recent_items(workspace, one, 9).await).unwrap();
    assert_eq!(of_one.len(), 2);

    let changed = document("Document 1, again");
    let app = AppName::parse("Claude Code").unwrap();
    let by_app = records.for_app(app.clone());
    (by_app.change_item(workspace, one, id(1), 1, changed).await).unwrap();
    assert_eq!(recent(1).await, [(one, id(1))]);
    let of_one = (records.list_recent_items(workspace, one, 9).await).unwrap();
    let by: Vec<_> = of_one.into_iter().map(|recent| recent.app).collect();
    assert_eq!(by, [Some(app), None]);
    assert_eq!(
        records.list_recent_items(id(0xa9), None, 9).await,
        Err(RecordError::WorkspaceNotFound)
    );
}

#[tokio::test]
async fn should_tell_when_any_project_of_the_workspace_was_last_saved() {
    let (folder, records) = records().await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let name = Line::parse("Personal").unwrap();
    (records.create_workspace(id(0xa2), name, None).await).unwrap();
    let saved = async |workspace| {
        let again = Records::new(folder.path());
        again.last_saved(workspace).await.unwrap().at
    };
    assert_eq!(saved(workspace).await, None);
    let first = create(&records, 1, document("Raft in one page")).await;
    assert_eq!(saved(workspace).await, Some(first.created_at));
    create(&records, 2, document("Leases")).await;
    let mut last = saved(workspace).await;
    let mut is_later = async || {
        let before = std::mem::replace(&mut last, saved(workspace).await);
        last > before
    };

    let own = document("Of the workspace itself");
    (records.create_item(workspace, None, id(3), None, own).await).unwrap();
    assert!(is_later().await);
    (records.link_items(workspace, project, id(1), id(2)).await).unwrap();
    assert!(is_later().await);
    (records.link_items(workspace, project, id(2), id(1)).await).unwrap();
    assert!(!is_later().await, "they were linked already");
    (records.delete_item(workspace, project, id(1), 1).await).unwrap();
    assert!(is_later().await);
    (records.delete_item(workspace, None, id(3), 1).await).unwrap();
    assert!(is_later().await);

    assert_eq!(saved(id(0xa2)).await, None);
    assert_eq!(
        records.last_saved(id(0xa3)).await,
        Err(RecordError::WorkspaceNotFound)
    );
}

#[tokio::test]
async fn should_keep_a_canvas_with_its_cards_and_lines() {
    let (folder, records) = records().await;
    let (card, shown) = (id(0xc1), id(0xc2));
    let details: ItemDetails = from_value(json!({"title": "How it works", "content": {
        "kind": "canvas",
        "nodes": [
            {"type": "text", "id": card, "x": -20, "y": 0, "width": 260, "height": 80, "colour": "red",
             "text": "Pays"},
            {"type": "item", "id": shown, "x": 400, "y": 0, "width": 400, "height": 400, "colour": null,
             "itemId": id(1)},
        ],
        "edges": [{"id": id(0xc3), "fromNode": card, "fromSide": "right", "fromEnd": "none",
            "toNode": shown, "toSide": "left", "toEnd": "arrow", "colour": null, "label": "as in",
            "style": "solid", "fromLabel": "", "toLabel": "", "bends": []}],
        "background": "dots",
    }}))
    .unwrap();
    create(&records, 1, document("Raft in one page")).await;
    create(&records, 2, details.clone()).await;

    // What a card shows can be deleted, and the canvas stays as it is.
    (records
        .delete_item(id(WORKSPACE), Some(id(PROJECT)), id(1), 1)
        .await)
        .unwrap();
    let records = Records::new(folder.path());

    let kept = (records
        .read_item(id(WORKSPACE), Some(id(PROJECT)), id(2))
        .await)
        .unwrap();
    assert_eq!(kept.details, details);
    assert_eq!(list(&records).await[0].kind, ItemKind::Canvas);
}
