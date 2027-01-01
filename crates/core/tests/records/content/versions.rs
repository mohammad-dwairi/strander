//! The versions of a document, kept in a real folder.

use serde_json::{from_value, json};
use strander_core::foundation::values::Line;
use strander_core::records::{
    AppName, Content, DocumentAt, Item, ItemDetails, PlaceToOpen, RecordError, Records,
    VersionOrigin,
};

use crate::support::id;

pub(super) const WORKSPACE: usize = 0xa1;
pub(super) const AT: fn() -> DocumentAt = || DocumentAt {
    workspace: id(WORKSPACE),
    project: None,
    id: id(1),
};

pub(super) const ITSELF: fn() -> PlaceToOpen = || PlaceToOpen {
    workspace_id: id(WORKSPACE),
    project_id: None,
};

fn says(text: &str) -> ItemDetails {
    from_value(
        json!({"title": "Checkout", "content": {"kind": "document", "text": text, "screens": "headings"}}),
    )
    .unwrap()
}

/// A document of the person in a folder of its own, and the records as Claude has them.
pub(super) async fn document(text: &str) -> (tempfile::TempDir, Records, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name, None).await).unwrap();
    (records.open_to_ai(vec![ITSELF()], true).await).unwrap();
    (records
        .create_item(id(WORKSPACE), None, id(1), None, says(text))
        .await)
        .unwrap();
    let claude = app(&records, "Claude");
    (folder, records, claude)
}

pub(super) fn app(records: &Records, name: &str) -> Records {
    records.for_app(AppName::parse(name).unwrap())
}

async fn read(records: &Records) -> Item {
    (records.read_item(id(WORKSPACE), None, id(1)).await).unwrap()
}

pub(super) async fn write(records: &Records, text: &str) {
    let revision = read(records).await.revision;
    (records
        .change_item(id(WORKSPACE), None, id(1), revision, says(text))
        .await)
        .unwrap();
}

/// Each version, the first one first: its author, what made it and its text.
async fn all(records: &Records) -> Vec<(String, VersionOrigin, String)> {
    let mut all = Vec::new();
    for version in (records.list_versions(AT()).await.unwrap().versions)
        .into_iter()
        .rev()
    {
        let text = (records.read_version(AT(), version.number).await)
            .unwrap()
            .text;
        let author = version
            .app
            .map_or("person".into(), |app| app.as_str().into());
        all.push((author, version.origin, text.as_str().to_owned()));
        assert_eq!(version.number as usize, all.len());
    }
    all
}

fn version(author: &str, origin: VersionOrigin, text: &str) -> (String, VersionOrigin, String) {
    (author.into(), origin, text.into())
}

use VersionOrigin::{Back, Saved, Typed, Written};

#[tokio::test]
async fn should_keep_what_the_person_typed_before_an_app_changes_it() {
    let (_folder, records, claude) = document("One").await;
    write(&records, "One two").await;
    assert_eq!(all(&records).await, []);

    write(&claude, "One three").await;
    write(&claude, "One three four").await;
    let expected = [
        version("person", Typed, "One two"),
        version("Claude", Written, "One three four"),
    ];
    assert_eq!(all(&records).await, expected);

    write(&records, "One three four, I say").await;
    assert!(records.list_versions(AT()).await.unwrap().is_typed_since);
    write(&claude, "Five").await;
    write(&app(&records, "Codex"), "Six").await;
    let more = [
        version("person", Typed, "One three four, I say"),
        version("Claude", Written, "Five"),
        version("Codex", Written, "Six"),
    ];
    assert_eq!(all(&records).await[2..], more);
}

#[tokio::test]
async fn should_make_no_version_of_an_app_that_took_its_change_back() {
    let (_folder, records, claude) = document("One").await;
    write(&claude, "Two").await;
    write(&claude, "One").await;

    assert_eq!(all(&records).await, [version("person", Typed, "One")]);
}

#[tokio::test]
async fn should_begin_with_what_an_app_created_and_with_nothing_empty() {
    let (_folder, records, claude) = document("").await;
    write(&claude, "A plan").await;
    assert_eq!(all(&records).await, [version("Claude", Written, "A plan")]);

    (claude
        .create_item(id(WORKSPACE), None, id(2), None, says("Another"))
        .await)
        .unwrap();
    let other = DocumentAt { id: id(2), ..AT() };
    let versions = claude.list_versions(other).await.unwrap();
    assert_eq!(versions.versions.len(), 1);
    // That it is there is told by Activity.
    assert!(!versions.versions[0].is_new);
    assert!(!versions.is_typed_since);
}

#[tokio::test]
async fn should_save_a_version_once_and_let_only_its_author_name_it() {
    let (_folder, records, claude) = document("One").await;
    let name = |name: &str| Some(Line::parse(name).unwrap());

    records.save_version(AT(), 1, None).await.unwrap();
    records
        .save_version(AT(), 1, name("For Lina"))
        .await
        .unwrap();
    let saved = claude
        .save_version(AT(), 1, name("Mine"))
        .await
        .unwrap()
        .versions;
    assert_eq!(saved.len(), 1);
    assert_eq!(saved[0].name, name("For Lina"));
    assert_eq!(saved[0].origin, Saved);

    write(&claude, "Two").await;
    let named = claude.save_version(AT(), 2, name("Shorter")).await.unwrap();
    assert_eq!(named.versions[0].name, name("Shorter"));
    assert_eq!(named.versions[0].origin, Written);
    assert_eq!(
        records.save_version(AT(), 1, None).await,
        Err(RecordError::ItemChanged)
    );
}

#[tokio::test]
async fn should_go_back_without_losing_what_was_typed() {
    let (_folder, records, claude) = document("One").await;
    write(&claude, "Two").await;
    write(&records, "Two and a half").await;

    let item = records.go_back_to_version(AT(), 3, 1).await.unwrap();
    let Content::Document(document) = item.details.content else {
        unreachable!()
    };
    assert_eq!((document.text.as_str(), item.revision), ("One", 4));
    let expected = [
        version("person", Typed, "One"),
        version("Claude", Written, "Two"),
        version("person", Typed, "Two and a half"),
        version("person", Back { to: 1 }, "One"),
    ];
    assert_eq!(all(&records).await, expected);

    // It says that already.
    records.go_back_to_version(AT(), 4, 1).await.unwrap();
    assert_eq!(all(&records).await.len(), 4);
    assert_eq!(
        records.go_back_to_version(AT(), 4, 9).await,
        Err(RecordError::VersionNotFound)
    );
    assert_eq!(
        records.go_back_to_version(AT(), 3, 1).await,
        Err(RecordError::ItemChanged)
    );
}

#[tokio::test]
async fn should_say_what_is_new_until_the_person_saw_it() {
    let (_folder, records, claude) = document("One").await;
    let is_new = async || records.list_items(id(WORKSPACE), None).await.unwrap()[0].has_new_version;
    assert!(!is_new().await);
    write(&claude, "Two").await;
    assert!(is_new().await);
    records.note_versions_seen(AT(), 1).await.unwrap();
    assert!(is_new().await);
    records.note_versions_seen(AT(), 2).await.unwrap();
    assert!(!is_new().await);

    write(&claude, "Three").await;
    assert!(is_new().await);
}

#[tokio::test]
async fn should_delete_the_versions_with_their_document() {
    let (folder, records, claude) = document("One").await;
    write(&claude, "A secret").await;
    write(&records, "Three").await;
    (records
        .save_version(AT(), 3, Line::parse("My secret").ok())
        .await)
        .unwrap();
    (records.delete_item(id(WORKSPACE), None, id(1), 3).await).unwrap();

    assert_eq!(
        records.list_versions(AT()).await,
        Err(RecordError::ItemNotFound)
    );
    let database = rusqlite::Connection::open(folder.path().join("strander.db")).unwrap();
    let left: i64 = database
        .query_row(
            "SELECT (SELECT count(*) FROM versions)
               + (SELECT count(*) FROM changes WHERE coalesce(before, after) LIKE '%secret%')",
            [],
            |row| row.get(0),
        )
        .unwrap();
    assert_eq!(left, 0);
}

#[tokio::test]
async fn should_have_versions_of_documents_alone_and_of_none_that_is_closed_to_ai() {
    let (_folder, records, claude) = document("One").await;
    let page =
        from_value(json!({"title": "Report", "content": {"kind": "page", "html": "<p>1</p>"}}))
            .unwrap();
    (records
        .create_item(id(WORKSPACE), None, id(2), None, page)
        .await)
        .unwrap();
    let page = DocumentAt { id: id(2), ..AT() };
    assert_eq!(
        records.list_versions(page).await,
        Err(RecordError::NoDocument)
    );
    assert_eq!(
        records.save_version(page, 1, None).await,
        Err(RecordError::NoDocument)
    );

    (records.open_to_ai(vec![ITSELF()], false).await).unwrap();
    assert!(claude.list_versions(AT()).await.is_err());
    assert!(claude.read_version(AT(), 1).await.is_err());
}
