//! What the database keeps of each change, read as whoever undoes or sends on a change will read it.

use rusqlite::Connection;
use serde_json::{Value, from_str, from_value, json};
use strander_core::foundation::values::Line;
use strander_core::records::{Colour, ItemDetails, Records, TicketSpot, TrackerAt, TrackerKey};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn document(text: &str) -> ItemDetails {
    from_value(json!({"title": "Raft", "content": {"kind": "document", "text": text, "screens": "headings"}})).unwrap()
}

fn line(text: &str) -> Line<80> {
    Line::parse(text).unwrap()
}

/// A workspace with one project, whose own changes are taken away, and a look into its database.
async fn records() -> (tempfile::TempDir, Records, Connection) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    (records
        .create_workspace(id(WORKSPACE), line("Acme"), None)
        .await)
        .unwrap();
    let details =
        from_value(json!({"name": "Checkout speed", "description": "", "instructions": ""}))
            .unwrap();
    (records
        .create_project(id(WORKSPACE), id(PROJECT), details, Colour::Blue, None)
        .await)
        .unwrap();
    let database = Connection::open(folder.path().join("strander.db")).unwrap();
    database.pragma_update(None, "foreign_keys", true).unwrap();
    database.execute("DELETE FROM operations", []).unwrap();
    (folder, records, database)
}

struct Change {
    operation: i64,
    what: String,
    before: Value,
    after: Value,
}

/// Every change, the first one first.
fn changes(database: &Connection) -> Vec<Change> {
    let json = |text: Option<String>| text.map_or(Value::Null, |text| from_str(&text).unwrap());
    (database
        .prepare("SELECT * FROM changes ORDER BY number")
        .unwrap())
    .query_map([], |row| {
        let [record, action] = ["record", "action"].map(|name| row.get::<_, String>(name));
        Ok(Change {
            operation: row.get("operation_id")?,
            what: format!("{} {}", action?, record?),
            before: json(row.get("before")?),
            after: json(row.get("after")?),
        })
    })
    .unwrap()
    .collect::<Result<_, _>>()
    .unwrap()
}

#[tokio::test]
async fn should_keep_what_was_and_what_is_and_join_the_saves_of_one_writing() {
    let (_folder, records, database) = records().await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    (records
        .create_item(workspace, project, id(1), None, document("One"))
        .await)
        .unwrap();
    let save =
        |revision, text| records.change_item(workspace, project, id(1), revision, document(text));
    save(1, "Two").await.unwrap();
    let read_up_to = changes(&database).last().unwrap().operation;
    save(2, "Three").await.unwrap();
    assert!(save(2, "Late").await.is_err());

    let all = changes(&database);
    assert_eq!(all.len(), 2);
    assert_eq!(all[0].what, "create item");
    assert_eq!(all[0].before, Value::Null);
    assert_eq!(all[1].what, "change item");
    let text = |value: &Value| value["details"]["content"]["text"].clone();
    assert_eq!(
        (text(&all[1].before), text(&all[1].after)),
        (json!("One"), json!("Three"))
    );
    assert_eq!(
        (&all[1].before["revision"], &all[1].after["revision"]),
        (&json!(1), &json!(3))
    );
    assert!(
        all[1].operation > read_up_to,
        "whoever read the change before reads it again"
    );
    let actor: String =
        (database.query_row("SELECT actor FROM operations", [], |row| row.get(0))).unwrap();
    assert_eq!(actor, "person");

    // A writing that began a while ago is over.
    (database.execute(
        "UPDATE operations SET began_at = began_at - 600000000000",
        [],
    ))
    .unwrap();
    save(3, "Four").await.unwrap();
    let all = changes(&database);
    assert_eq!(all.len(), 3);
    assert_eq!(text(&all[2].before), json!("Three"));
}

#[tokio::test]
async fn should_keep_where_a_moved_one_was_and_all_that_a_deleted_folder_did_together() {
    let (_folder, records, database) = records().await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let folder = |new, name| records.create_folder(workspace, project, id(new), None, line(name));
    folder(1, "Payments").await.unwrap();
    for (item, at) in [(11, Some(id(1))), (12, None), (13, None)] {
        (records
            .create_item(workspace, project, id(item), at, document(""))
            .await)
            .unwrap();
    }
    (records.link_items(workspace, project, id(13), id(12)).await).unwrap();
    let created = changes(&database).len();
    let since = || changes(&database).split_off(created);
    assert_eq!(
        changes(&database)[created - 1].after,
        json!([id(12), id(13)])
    );

    (records
        .move_item(workspace, project, id(13), Some(id(1)), Some(id(11)))
        .await)
        .unwrap();
    let spot = |folder: Option<usize>, before: Option<usize>| json!({"folderId": folder.map(id), "beforeId": before.map(id)});
    let moved = &since()[0];
    assert_eq!(moved.what, "move item");
    assert_eq!(
        (&moved.before, &moved.after),
        (&spot(None, None), &spot(Some(1), Some(11)))
    );

    (records.delete_folder(workspace, project, id(1), 1).await).unwrap();
    let deleted = &since()[1..];
    let what: Vec<_> = deleted.iter().map(|change| change.what.as_str()).collect();
    assert_eq!(what, ["move item", "move item", "delete folder"]);
    assert!(
        deleted
            .iter()
            .all(|change| change.operation == deleted[0].operation)
    );
    assert_eq!(deleted[0].before, spot(Some(1), Some(11)));
    assert_eq!(deleted[0].after, spot(None, Some(11)));
    assert_eq!(deleted[1].before, spot(Some(1), None));
    assert_eq!(deleted[1].after, spot(None, Some(12)));
    assert_eq!(deleted[2].before["name"], "Payments");
}

/// A tracker that uses sprints, with one ticket.
async fn with_tracker(records: &Records) -> TrackerAt {
    let at = TrackerAt {
        workspace_id: id(WORKSPACE),
        project_id: id(PROJECT),
        id: id(0xc1),
    };
    let details = from_value(json!({"name": "a secret", "usesSprints": true})).unwrap();
    let tracker = records.create_tracker(at, TrackerKey::parse("PAY").unwrap(), details);
    tracker.await.unwrap();
    create_ticket(records, at, 1).await;
    at
}

async fn create_ticket(records: &Records, at: TrackerAt, new: usize) {
    let start = json!({"kind": "task", "title": "a secret", "partOf": null});
    let start = from_value(start).unwrap();
    let last = TicketSpot { before_id: None };
    (records
        .create_ticket(at, id(new), start, vec![], last)
        .await)
        .unwrap();
}

#[tokio::test]
async fn should_never_join_a_change_into_an_operation_that_did_more() {
    let (_folder, records, database) = records().await;
    let at = with_tracker(&records).await;
    create_ticket(&records, at, 2).await;
    let sprint = records.read_board(at).await.unwrap().sprints[0].clone();
    let into = || vec![from_value(json!({"name": "sprint", "value": sprint.id})).unwrap()];
    for ticket in [1, 2] {
        (records.arrange_ticket(at, id(ticket), into(), None).await).unwrap();
    }
    let start = records.start_sprint(at, sprint.id, 1, sprint.details);
    start.await.unwrap();
    (records.finish_sprint(at, sprint.id, None).await).unwrap();
    let finished = changes(&database).last().unwrap().operation;
    let of_finish = || {
        let all = changes(&database).into_iter();
        all.filter(|change| change.operation == finished)
            .map(|change| change.what)
            .collect::<Vec<_>>()
    };
    let all = ["change ticket", "change ticket", "change sprint"];
    assert_eq!(of_finish(), all);

    let chosen = vec![from_value(json!({"name": "points", "value": 3})).unwrap()];
    let before = Some(TicketSpot {
        before_id: Some(id(1)),
    });
    (records.arrange_ticket(at, id(2), chosen, before).await).unwrap();

    assert_eq!(of_finish(), all);
    let since = changes(&database);
    let [chosen, moved] = &since[since.len() - 2..] else {
        panic!("there are more")
    };
    assert_eq!(chosen.what, "change ticket");
    assert_eq!(
        (&chosen.before["points"], &chosen.after["points"]),
        (&Value::Null, &json!(3))
    );
    assert_eq!(chosen.after["place"], Value::Null, "a move tells of that");
    assert_eq!(moved.what, "move ticket");
    assert_eq!(moved.before, json!({"beforeId": null}));
    assert_eq!(moved.after, json!({"beforeId": id(1)}));
}

#[tokio::test]
async fn should_count_nothing_as_done_when_a_ticket_is_arranged_as_it_is() {
    let (_folder, records, database) = records().await;
    let at = with_tracker(&records).await;
    let operations = || -> usize {
        (database.query_row("SELECT count(*) FROM operations", [], |row| row.get(0))).unwrap()
    };
    let before = operations();

    let same = vec![from_value(json!({"name": "priority", "value": "medium"})).unwrap()];
    let last = Some(TicketSpot { before_id: None });
    (records.arrange_ticket(at, id(1), same, last).await).unwrap();

    assert_eq!(operations(), before);
}

#[tokio::test]
async fn should_keep_nothing_of_a_tracker_that_was_deleted() {
    let (folder, records, database) = records().await;
    let at = with_tracker(&records).await;
    create_ticket(&records, at, 2).await;
    for ticket in [1, 2] {
        let text = Line::parse("a secret").unwrap();
        (records
            .add_criterion(at, id(ticket), id(10 + ticket), text)
            .await)
            .unwrap();
        let text = from_value(json!("a secret")).unwrap();
        (records
            .add_comment(at, id(ticket), id(20 + ticket), text)
            .await)
            .unwrap();
    }
    let sprint = records.read_board(at).await.unwrap().sprints[0].id;
    let details = from_value(json!({"goal": "a secret", "days": null})).unwrap();
    (records.change_sprint(at, sprint, 1, details).await).unwrap();
    (records.delete_ticket(at, id(1), 1).await).unwrap();
    (records.delete_tracker(at, 1).await).unwrap();

    for change in changes(&database) {
        let said = (change.before, change.after);
        assert_eq!(said, (Value::Null, Value::Null), "{}", change.what);
    }
    (database.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(()))).unwrap();
    let bytes = std::fs::read(folder.path().join("strander.db")).unwrap();
    assert!(!bytes.windows(8).any(|bytes| bytes == b"a secret"));
}

/// The dialogs say that it is deleted for good.
#[tokio::test]
async fn should_keep_nothing_of_what_was_deleted_for_good() {
    let (folder, records, database) = records().await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let remember =
        from_value(json!({"text": "a secret", "day": "2027-01-11", "time": null})).unwrap();
    let mine = records.list_workspaces().await.unwrap()[0].id;
    (records.create_reminder(mine, id(9), remember).await).unwrap();
    for (project, item) in [(None, 1), (project, 2)] {
        (records
            .create_item(workspace, project, id(item), None, document("a secret"))
            .await)
            .unwrap();
        (records
            .change_item(workspace, project, id(item), 1, document("a secret, again"))
            .await)
            .unwrap();
    }

    (records.delete_item(workspace, None, id(1), 2).await).unwrap();
    (records.delete_project(workspace, id(PROJECT), 1).await).unwrap();
    (records.delete_reminder(mine, id(9), 1).await).unwrap();

    assert_eq!(changes(&database).len(), 8);
    for change in changes(&database) {
        assert_eq!(
            (change.before, change.after),
            (Value::Null, Value::Null),
            "{}",
            change.what
        );
    }
    // Nor do the bytes of the file say it, once what was written lately is in it.
    (database.query_row("PRAGMA wal_checkpoint(TRUNCATE)", [], |_| Ok(()))).unwrap();
    let bytes = std::fs::read(folder.path().join("strander.db")).unwrap();
    assert!(!bytes.windows(8).any(|bytes| bytes == b"a secret"));
}

#[tokio::test]
async fn should_let_go_of_a_change_after_ninety_days_and_never_give_its_number_again() {
    let (folder, records, database) = records().await;
    let project = Some(id(PROJECT));
    let create = |item| records.create_item(id(WORKSPACE), project, id(item), None, document(""));
    create(1).await.unwrap();
    let day: i64 = 86_400_000_000_000;
    (database.execute("UPDATE operations SET at = at - ?1", [91 * day])).unwrap();
    let old = changes(&database)[0].operation;

    let next_launch = Records::new(folder.path());
    next_launch.list_workspaces().await.unwrap();
    assert!(changes(&database).is_empty());

    create(2).await.unwrap();
    assert!(changes(&database)[0].operation > old);
    let items = next_launch.list_items(id(WORKSPACE), project).await;
    assert_eq!(items.unwrap().len(), 2, "the items stay");
}
