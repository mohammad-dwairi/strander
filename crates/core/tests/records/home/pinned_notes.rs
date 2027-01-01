//! The pinned notes on the home pages, kept in a real folder.

use serde_json::{from_value, json};
use strander_core::foundation::values::Line;
use strander_core::records::{
    AppName, Colour, MOST_PINNED_NOTES, PinnedNoteDetails, RecordError, Records,
};

use crate::support::id;

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;

fn says(title: &str, text: &str) -> PinnedNoteDetails {
    from_value(json!({"title": title, "text": text})).unwrap()
}

async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name, None).await).unwrap();
    let details =
        from_value(json!({"name": "Checkout", "description": "", "instructions": ""})).unwrap();
    (records
        .create_project(id(WORKSPACE), id(PROJECT), details, Colour::Blue, None)
        .await)
        .unwrap();
    (folder, records)
}

#[tokio::test]
async fn should_keep_pinned_notes_for_the_next_launch_until_they_are_deleted() {
    let (folder, records) = records().await;
    let workspace = id(WORKSPACE);
    for project in [None, Some(id(PROJECT))] {
        let (one, two) = match project {
            None => (id(1), id(2)),
            Some(_) => (id(3), id(4)),
        };
        let freeze = says("Code freeze", "Only fixes.\nAsk first.");
        let first = records.create_pinned_note(workspace, project, one, freeze.clone());
        let first = first.await.unwrap();
        assert_eq!((first.revision, &first.author_app), (1, &None));
        let again = records.create_pinned_note(workspace, project, one, says("Another", ""));
        assert_eq!(
            again.await,
            Ok(first.clone()),
            "the same id is the same one"
        );
        let second = records.create_pinned_note(workspace, project, two, says("Reviews", ""));
        let second = second.await.unwrap();

        let longer = says("Code freeze", "Only fixes.");
        let changed = records.change_pinned_note(workspace, project, one, 1, longer.clone());
        let changed = changed.await.unwrap();
        assert_eq!((changed.revision, &changed.details), (2, &longer));
        assert_eq!(changed.created_at, first.created_at);
        assert_eq!(changed.author_id, first.author_id);
        assert_eq!(
            (records.change_pinned_note(workspace, project, one, 1, freeze)).await,
            Err(RecordError::PinnedNoteChanged)
        );

        let records = Records::new(folder.path());
        assert_eq!(
            records.list_pinned_notes(workspace, project).await,
            Ok(vec![second.clone(), changed]),
            "the newest is first, whatever was changed last"
        );
        assert_eq!(
            (records.delete_pinned_note(workspace, project, one, 1)).await,
            Err(RecordError::PinnedNoteChanged)
        );
        (records.delete_pinned_note(workspace, project, one, 2).await).unwrap();
        assert_eq!(
            records.list_pinned_notes(workspace, project).await,
            Ok(vec![second])
        );
        assert_eq!(
            (records.delete_pinned_note(workspace, project, one, 2)).await,
            Err(RecordError::PinnedNoteNotFound)
        );
    }
}

#[tokio::test]
async fn should_keep_the_pinned_notes_of_a_place_from_every_other() {
    let (_folder, records) = records().await;
    let (workspace, project, other) = (id(WORKSPACE), Some(id(PROJECT)), id(0xa2));
    let name = Line::parse("Home").unwrap();
    records.create_workspace(other, name, None).await.unwrap();
    let freeze = says("Code freeze", "");
    let made = records.create_pinned_note(workspace, project, id(1), freeze.clone());
    made.await.unwrap();

    for (workspace, project) in [(workspace, None), (other, None)] {
        assert_eq!(
            records.list_pinned_notes(workspace, project).await,
            Ok(vec![])
        );
        let refused = Err(RecordError::PinnedNoteNotFound);
        let made = records.create_pinned_note(workspace, project, id(1), freeze.clone());
        assert_eq!(made.await, refused);
        let changed = records.change_pinned_note(workspace, project, id(1), 1, freeze.clone());
        assert_eq!(changed.await, refused);
        assert_eq!(
            (records.delete_pinned_note(workspace, project, id(1), 1)).await,
            Err(RecordError::PinnedNoteNotFound)
        );
    }
    assert_eq!(
        records.list_pinned_notes(other, project).await,
        Err(RecordError::ProjectNotFound)
    );
}

#[tokio::test]
async fn should_have_only_so_many_on_each_home_page() {
    let (_folder, records) = records().await;
    let workspace = id(WORKSPACE);
    for number in 0..MOST_PINNED_NOTES {
        let made = records.create_pinned_note(workspace, None, id(number), says("One", ""));
        made.await.unwrap();
    }

    let more = records.create_pinned_note(workspace, None, id(0xff), says("One", ""));
    assert_eq!(more.await, Err(RecordError::TooManyPinnedNotes));
    let personal = records.list_workspaces().await.unwrap()[0].id;
    for (workspace, project, of) in [(workspace, Some(id(PROJECT)), 0xff), (personal, None, 0xfe)] {
        let elsewhere = records.create_pinned_note(workspace, project, id(of), says("One", ""));
        elsewhere.await.unwrap();
    }
}

#[tokio::test]
async fn should_say_which_app_wrote_one_and_delete_those_of_a_project_with_it() {
    let (_folder, records) = records().await;
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));
    let name = AppName::parse("Claude Code").unwrap();
    let app = records.for_app(name.clone());
    let made = app.create_pinned_note(workspace, project, id(1), says("Released", ""));
    made.await.unwrap();
    let at_home = records.create_pinned_note(workspace, None, id(2), says("Hello", ""));
    let at_home = at_home.await.unwrap();

    let listed = records.list_pinned_notes(workspace, project).await;
    assert_eq!(listed.unwrap()[0].author_app, Some(name));

    let revision = records.list_projects(workspace).await.unwrap()[0].revision;
    (records
        .delete_project(workspace, id(PROJECT), revision)
        .await)
        .unwrap();
    assert_eq!(
        records.list_pinned_notes(workspace, None).await,
        Ok(vec![at_home])
    );
}

#[test]
fn should_require_a_title_of_one_line() {
    let read =
        |title: &str| from_value::<PinnedNoteDetails>(json!({"title": title, "text": ""})).is_ok();
    assert!(read("Code freeze"));
    assert!(!read(" "));
    assert!(!read("Code\nfreeze"));
    assert!(!read(&"a".repeat(121)));
}
