//! The reminders of a workspace, kept in a real folder.

use serde_json::{from_value, json};
use strander_core::records::{MOST_REMINDERS, RecordError, Records, ReminderDetails};
use strander_core::values::{Id, Line};

const WORKSPACE: usize = 0xa1;

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

fn on(day: &str, text: &str) -> ReminderDetails {
    from_value(json!({"text": text, "day": day})).unwrap()
}

async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name).await).unwrap();
    (folder, records)
}

#[tokio::test]
async fn should_keep_reminders_for_the_next_launch_until_they_are_deleted() {
    let (folder, records) = records().await;
    let workspace = id(WORKSPACE);
    let ask = on("2027-01-11", "Ask Lina");
    let first = (records.create_reminder(workspace, id(1), ask.clone()).await).unwrap();
    let again = on("2027-01-12", "Another");
    let same = records.create_reminder(workspace, id(1), again).await;
    assert_eq!(same.as_ref(), Ok(&first), "the same id is the same one");

    let done = (records
        .change_reminder(workspace, id(1), 1, ask.clone(), true)
        .await)
        .unwrap();
    assert!(done.done_at.is_some());
    let moved = on("2027-01-13", "Ask Lina");
    let still = (records
        .change_reminder(workspace, id(1), 2, moved, true)
        .await)
        .unwrap();
    assert_eq!(still.done_at, done.done_at, "it was done only once");
    let open = (records
        .change_reminder(workspace, id(1), 3, ask.clone(), false)
        .await)
        .unwrap();
    assert_eq!(open.done_at, None);
    assert_eq!(
        (records.change_reminder(workspace, id(1), 3, ask, true)).await,
        Err(RecordError::ReminderChanged)
    );

    let records = Records::new(folder.path());
    assert_eq!(records.list_reminders(workspace).await, Ok(vec![open]));
    assert_eq!(
        records.delete_reminder(workspace, id(1), 1).await,
        Err(RecordError::ReminderChanged)
    );
    (records.delete_reminder(workspace, id(1), 4).await).unwrap();
    assert_eq!(records.list_reminders(workspace).await, Ok(vec![]));
    assert_eq!(
        records.delete_reminder(workspace, id(1), 4).await,
        Err(RecordError::ReminderNotFound)
    );
}

#[tokio::test]
async fn should_keep_the_reminders_of_a_workspace_from_every_other() {
    let (_folder, records) = records().await;
    let other = id(0xa2);
    assert_eq!(
        records.list_reminders(other).await,
        Err(RecordError::WorkspaceNotFound)
    );
    (records
        .create_workspace(other, Line::parse("Home").unwrap())
        .await)
        .unwrap();
    let ask = on("2027-01-11", "Ask Lina");
    (records
        .create_reminder(id(WORKSPACE), id(1), ask.clone())
        .await)
        .unwrap();

    assert_eq!(records.list_reminders(other).await, Ok(vec![]));
    assert_eq!(
        records.change_reminder(other, id(1), 1, ask, true).await,
        Err(RecordError::ReminderNotFound)
    );
}

#[tokio::test]
async fn should_give_up_the_one_that_was_done_first_for_a_new_one_when_there_are_too_many() {
    let (_folder, records) = records().await;
    let workspace = id(WORKSPACE);
    for number in 0..MOST_REMINDERS {
        let one = on("2027-01-11", "One");
        (records.create_reminder(workspace, id(number), one).await).unwrap();
    }
    let more = on("2027-01-11", "One more");
    let create = || records.create_reminder(workspace, id(0xffff), more.clone());

    assert_eq!(create().await, Err(RecordError::TooManyReminders));
    for number in [7, 3] {
        let done = on("2027-01-11", "One");
        (records
            .change_reminder(workspace, id(number), 1, done, true)
            .await)
            .unwrap();
    }
    create().await.unwrap();

    let left = records.list_reminders(workspace).await.unwrap();
    assert_eq!(left.len(), MOST_REMINDERS);
    assert!(left.iter().all(|reminder| reminder.id != id(7)));
    assert!(left.iter().any(|reminder| reminder.id == id(3)));
}
