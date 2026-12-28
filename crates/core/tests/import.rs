//! What an older Strander kept in JSON files, and what becomes of it.

use std::fs;
use std::path::Path;
use std::time::{Duration, SystemTime};

use serde_json::{Value, from_str, json};
use strander_core::records::{ItemKind, RecordError, Records};
use strander_core::values::{Id, Line};

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const CREATED: &str = "2026-12-01T08:00:00.123456789Z";
const CHANGED: &str = "2026-12-20T08:00:00Z";

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

fn write(folder: &Path, name: &str, file: &Value) {
    let path = folder.join(name);
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(path, file.to_string()).unwrap();
}

fn record(number: usize, more: Value) -> Value {
    let mut record =
        json!({"id": id(number), "revision": 3, "createdAt": CREATED, "updatedAt": CHANGED});
    (record.as_object_mut().unwrap()).extend(more.as_object().unwrap().clone());
    record
}

fn workspace(number: usize, name: &str) -> Value {
    record(number, json!({"name": name}))
}

fn project(number: usize, workspace: usize) -> Value {
    let details = json!({"name": format!("Project {number}"), "description": "Ship it"});
    record(
        number,
        json!({"workspaceId": id(workspace), "colour": "red", "details": details}),
    )
}

fn projects() -> Value {
    json!({"version": 3, "workspaces": [workspace(WORKSPACE, "Acme")],
        "projects": [project(PROJECT, WORKSPACE)]})
}

fn item(number: usize, kind: &str, title: &str, more: Value) -> Value {
    let details = json!({"title": title, "content": {"kind": kind, "text": "One leader."}});
    let mut item = record(number, json!({"details": details}));
    (item.as_object_mut().unwrap()).extend(more.as_object().unwrap().clone());
    item
}

fn folder(number: usize, name: &str, more: Value) -> Value {
    let mut folder = record(number, json!({"name": name, "parentId": null}));
    (folder.as_object_mut().unwrap()).extend(more.as_object().unwrap().clone());
    folder
}

fn of_project() -> String {
    format!("items/{}.json", id(PROJECT))
}

fn of_workspace() -> String {
    format!("items/workspace-{}.json", id(WORKSPACE))
}

fn of_reminders() -> String {
    format!("reminders/{}.json", id(WORKSPACE))
}

/// Every file in `folder` but the database, by its name, at any depth.
fn files(folder: &Path) -> Vec<(String, String)> {
    let mut files = Vec::new();
    let mut folders = vec![folder.to_owned()];
    while let Some(next) = folders.pop() {
        for entry in fs::read_dir(next).unwrap() {
            let path = entry.unwrap().path();
            let name = path
                .strip_prefix(folder)
                .unwrap()
                .to_str()
                .unwrap()
                .to_owned();
            if path.is_dir() {
                folders.push(path);
            } else if !name.starts_with("strander.db") {
                files.push((name, fs::read_to_string(&path).unwrap()));
            }
        }
    }
    files.sort();
    files
}

/// Files of the last version, with one thing of every kind in them.
fn write_all(folder: &Path) {
    write(folder, "projects.json", &projects());
    let content = json!({"kind": "plan", "goal": "Under 400 ms", "approach": "",
        "decisions": [{"title": null, "why": "Nobody waits", "insteadOf": ""}],
        "steps": ["Keep the connection warm"], "openQuestions": ""});
    let plan = record(
        12,
        json!({"folderId": id(2), "place": 7,
        "details": {"title": "Under 400 ms", "content": content}}),
    );
    let in_folder = json!({"folderId": null, "place": 3});
    let items = [item(11, "document", "Raft", in_folder), plan];
    // The inner folder is older than the one that it was moved into.
    let folders = [
        self::folder(1, "API", json!({"parentId": id(2), "place": 5})),
        self::folder(2, "Payments", json!({"place": 4})),
    ];
    let links = [[id(12), id(11)], [id(11), id(0xdead)]];
    write(
        folder,
        &of_project(),
        &json!({"version": 4, "folders": folders, "items": items, "links": links}),
    );
    let own = [item(
        13,
        "scratch",
        "Milk",
        json!({"folderId": null, "place": 1}),
    )];
    write(
        folder,
        &of_workspace(),
        &json!({"version": 5, "folders": [], "items": own, "links": []}),
    );
    let reminder = record(
        21,
        json!({"doneAt": CHANGED,
        "details": {"text": "Ask Lina", "day": "2027-01-11"}}),
    );
    write(
        folder,
        &of_reminders(),
        &json!({"version": 1, "reminders": [reminder]}),
    );
}

#[tokio::test]
async fn should_take_over_everything_and_keep_the_files_in_a_folder_of_their_own() {
    let data = tempfile::tempdir().unwrap();
    write_all(data.path());
    let old = files(data.path());
    let written = SystemTime::UNIX_EPOCH + Duration::from_secs(1_800_000_000);
    for (name, _) in &old {
        let file = fs::File::options().write(true).open(data.path().join(name));
        file.unwrap().set_modified(written).unwrap();
    }
    let (workspace, project) = (id(WORKSPACE), Some(id(PROJECT)));

    for _ in 0..2 {
        let records = Records::new(data.path());
        let value = |record: Value| record;
        let workspaces = records.list_workspaces().await.unwrap();
        let mut were = projects()["workspaces"].take();
        for workspace in were.as_array_mut().unwrap() {
            workspace["isPersonal"] = json!(false);
        }
        assert_eq!(value(json!(workspaces[1..])), were);
        let mine = workspaces[0].id;
        assert!(workspaces[0].is_personal);
        let projects_now = records.list_projects(workspace).await.unwrap();
        assert_eq!(value(json!(projects_now)), projects()["projects"]);

        let file: Value = from_str(
            &old.iter()
                .find(|(name, _)| *name == of_project())
                .unwrap()
                .1,
        )
        .unwrap();
        assert_eq!(
            json!(records.list_folders(workspace, project).await.unwrap()),
            file["folders"]
        );
        let items = records.list_items(workspace, project).await.unwrap();
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].linked, [id(12)]);
        assert_eq!(items[1].linked, [id(11)]);
        for (item, was) in items.iter().zip(file["items"].as_array().unwrap()) {
            let whole = json!(
                records
                    .read_item(workspace, project, item.id)
                    .await
                    .unwrap()
            );
            let mut was = was.clone();
            if was["details"]["content"]["kind"] == "document" {
                // The files said nothing of a presentation.
                was["details"]["content"]["screens"] = json!("headings");
            }
            for (field, was) in was.as_object().unwrap() {
                assert_eq!(&whole[field], was, "{field}");
            }
        }
        assert_eq!(records.list_items(workspace, None).await, Ok(vec![]));
        let own = records.list_items(mine, None).await.unwrap();
        assert_eq!(own[0].kind, ItemKind::Scratch);
        let reminders = json!(records.list_reminders(mine).await.unwrap());
        assert_eq!(reminders[0]["doneAt"], CHANGED);
        assert_eq!(reminders[0]["details"]["text"], "Ask Lina");
        assert_eq!(
            records.last_saved(workspace).await.unwrap().at,
            Some(written.into())
        );

        let mut kept = files(data.path());
        // An older Strander takes this one for that of a newer one, and leaves everything alone.
        let left: Value = from_str(&kept.pop().unwrap().1).unwrap();
        assert_eq!(left, json!({"version": 4, "movedTo": "strander.db"}));
        let kept_as: Vec<_> = (old.iter())
            .map(|(name, text)| (format!("before-database/{name}"), text.clone()))
            .collect();
        assert_eq!(kept, kept_as);
    }
}

#[tokio::test]
async fn should_go_on_with_files_that_were_not_all_put_aside() {
    let data = tempfile::tempdir().unwrap();
    write_all(data.path());
    let old = files(data.path());
    Records::new(data.path()).list_workspaces().await.unwrap();
    let done = files(data.path());
    // The app was stopped after the copy and the first folder.
    let kept = data.path().join("before-database");
    fs::copy(
        kept.join("projects.json"),
        data.path().join("projects.json"),
    )
    .unwrap();
    fs::rename(kept.join("reminders"), data.path().join("reminders")).unwrap();

    Records::new(data.path()).list_workspaces().await.unwrap();
    assert_eq!(files(data.path()), done);

    // Files that somebody put back are read no more, and take the place of no others.
    write_all(data.path());
    Records::new(data.path()).list_workspaces().await.unwrap();
    let again = files(data.path());
    assert_eq!(again.len(), done.len() + old.len());
    assert!(
        again
            .iter()
            .any(|(name, _)| name == "before-database-2/projects.json")
    );
}

#[tokio::test]
async fn should_make_no_database_of_files_it_cannot_read_and_leave_them_as_they_are() {
    let twice = json!({"version": 4, "items": [], "links": [], "folders":
        [folder(1, "One", json!({})), folder(1, "Two", json!({}))]});
    let circle = json!({"version": 4, "items": [], "links": [], "folders":
        [folder(1, "One", json!({"parentId": id(2)})), folder(2, "Two", json!({"parentId": id(1)}))]});
    let nowhere = json!({"version": 4, "folders": [], "links": [], "items":
        [item(1, "document", "One", json!({"folderId": id(9)}))]});
    let two_items = json!({"version": 4, "folders": [], "links": [], "items":
        [item(1, "document", "One", json!({})), item(1, "document", "Two", json!({}))]});
    // A file of the last version has no note.
    let note = json!({"version": 4, "folders": [], "links": [], "items":
        [item(1, "note", "One", json!({}))]});
    let (projects_file, items, reminders) =
        ("projects.json".to_owned(), of_project(), of_reminders());
    for (name, text, code) in [
        (
            &projects_file,
            r#"{"version": 3, "workspaces": [{"name": "half"#.into(),
            "records",
        ),
        (
            &projects_file,
            r#"{"version": 3, "projects": {}}"#.into(),
            "records",
        ),
        (
            &projects_file,
            r#"{"version": 4, "projects": {}}"#.into(),
            "newer",
        ),
        (&items, r#"{"version": 1, "items": ["#.into(), "items"),
        (
            &items,
            r#"{"version": 1, "items": [], "links": [], "more": 1}"#.into(),
            "items",
        ),
        (&items, r#"{"version": 5}"#.into(), "newer"),
        (&items, twice.to_string(), "items"),
        (&items, circle.to_string(), "items"),
        (&items, nowhere.to_string(), "items"),
        (&items, two_items.to_string(), "items"),
        (&items, note.to_string(), "items"),
        (
            &reminders,
            r#"{"version": 1, "reminders": ["#.into(),
            "reminders",
        ),
        (
            &reminders,
            r#"{"version": 1, "reminders": [], "more": 1}"#.into(),
            "reminders",
        ),
        (&reminders, r#"{"version": 2}"#.into(), "newer"),
    ] {
        let data = tempfile::tempdir().unwrap();
        write_all(data.path());
        let whole = fs::read(data.path().join(name)).unwrap();
        fs::write(data.path().join(name), &text).unwrap();
        let old = files(data.path());
        let records = Records::new(data.path());

        let refused = (records
            .create_workspace(id(1), Line::parse("New").unwrap())
            .await)
            .unwrap_err();

        let (is, place) = match refused {
            RecordError::Damaged(place) => ("records", place),
            RecordError::ItemsDamaged(place) => ("items", place),
            RecordError::RemindersDamaged(place) => ("reminders", place),
            RecordError::NewerVersion => ("newer", name.clone()),
            other => panic!("{text}: {other:?}"),
        };
        assert_eq!(is, code, "{text}");
        assert!(place.contains(name.as_str()), "it names the file: {place}");
        assert_eq!(files(data.path()), old);
        assert!(!data.path().join("strander.db").exists(), "{text}");

        // Once the person has restored the file, the next try takes it.
        fs::write(data.path().join(name), whole).unwrap();
        assert_eq!(
            records.list_projects(id(WORKSPACE)).await.unwrap().len(),
            1,
            "{text}"
        );
    }
}

#[tokio::test]
async fn should_never_begin_anew_when_the_database_is_gone() {
    let data = tempfile::tempdir().unwrap();
    write_all(data.path());
    drop(Records::new(data.path()).list_workspaces().await.unwrap());
    for name in ["strander.db", "strander.db-wal", "strander.db-shm"] {
        let _ = fs::remove_file(data.path().join(name));
    }

    let refused = Records::new(data.path()).list_workspaces().await;

    assert!(
        matches!(refused, Err(RecordError::Damaged(_))),
        "{refused:?}"
    );
    assert!(!data.path().join("strander.db").exists());
}

#[tokio::test]
async fn should_put_the_projects_of_the_first_version_into_one_workspace() {
    let data = tempfile::tempdir().unwrap();
    let project = |number: usize, measure: Value| {
        record(
            number,
            json!({"colour": "red",
            "details": {"name": "One", "goal": {"statement": "Ship it", "measure": measure}}}),
        )
    };
    let measure = json!({"start": 940.0, "current": 610.0, "target": 400.0, "unit": "ms"});
    let projects = [project(1, measure), project(2, Value::Null)];
    write(
        data.path(),
        "projects.json",
        &json!({"version": 1, "projects": projects}),
    );
    let records = Records::new(data.path());

    let workspaces = records.list_workspaces().await.unwrap();
    assert_eq!(workspaces.len(), 2);
    assert_eq!(workspaces[1].name.as_str(), "My workspace");
    // The workspace stays, also when the project it has the id of goes.
    (records.delete_project(workspaces[1].id, id(1), 3).await).unwrap();
    assert_eq!(records.list_workspaces().await.as_ref(), Ok(&workspaces));
    let left = records.list_projects(workspaces[1].id).await.unwrap();
    assert_eq!((left.len(), left[0].revision), (1, 3));
    assert_eq!(left[0].details.description.as_str(), "Ship it");
}

#[tokio::test]
async fn should_make_the_goals_of_the_second_version_descriptions() {
    let data = tempfile::tempdir().unwrap();
    let mut file = projects();
    file["version"] = json!(2);
    file["projects"][0]["details"] = json!({"name": "One", "goal": "Ship it"});
    write(data.path(), "projects.json", &file);

    let projects = Records::new(data.path())
        .list_projects(id(WORKSPACE))
        .await
        .unwrap();

    assert_eq!((projects.len(), projects[0].revision), (1, 3));
    assert_eq!(
        json!(projects[0].details),
        json!({"name": "One", "description": "Ship it"})
    );
}

#[tokio::test]
async fn should_read_the_items_of_every_older_version() {
    let (workspace, own, in_project) = (id(WORKSPACE), None, Some(id(PROJECT)));
    // Before folders, before an order, and before a note became a document.
    for (at, version) in [
        (in_project, 1),
        (in_project, 2),
        (in_project, 3),
        (own, 2),
        (own, 3),
        (own, 4),
    ] {
        let has_order = version == if at.is_some() { 3 } else { 4 };
        let has_folders = version > if at.is_some() { 1 } else { 2 };
        let data = tempfile::tempdir().unwrap();
        write(data.path(), "projects.json", &projects());
        let place = |place: u32| {
            if has_order {
                json!({"place": place})
            } else {
                json!({})
            }
        };
        let items = [
            item(11, "note", "Zebra", place(1)),
            item(12, "note", "Ant", place(2)),
        ];
        let mut file = json!({"version": version, "items": items, "links": [[id(11), id(12)]]});
        if has_folders {
            let folders = [(1, "Part 10", 3), (2, "part 9", 4), (3, "Archive", 5)]
                .map(|(number, name, at)| folder(number, name, place(at)));
            file["folders"] = json!(folders);
        }
        let name = if at.is_some() {
            of_project()
        } else {
            of_workspace()
        };
        write(data.path(), &name, &file);
        let records = Records::new(data.path());

        let items = records.list_items(workspace, at).await.unwrap();
        assert!(
            items
                .iter()
                .all(|item| item.kind == ItemKind::Document && item.revision == 3)
        );
        assert_eq!(items[0].linked, [id(12)]);
        for (number, title) in [(11, "Zebra"), (12, "Ant")] {
            let read = records.read_item(workspace, at, id(number)).await.unwrap();
            assert_eq!(
                json!(read.details),
                json!({"title": title, "content": {"kind": "document", "text": "One leader.", "screens": "headings"}})
            );
        }
        let folders = records.list_folders(workspace, at).await.unwrap();
        let mut order: Vec<_> = (folders.iter().map(|folder| (folder.place, folder.id)))
            .chain(items.iter().map(|item| (item.place, item.id)))
            .collect();
        order.sort_unstable();
        let order: Vec<_> = order.into_iter().map(|(_, id)| id).collect();
        match (has_order, has_folders) {
            (true, _) => assert_eq!(order, [11, 12, 1, 2, 3].map(id)),
            (_, true) => assert_eq!(order, [3, 2, 1, 12, 11].map(id)),
            _ => assert_eq!(order, [12, 11].map(id)),
        }
    }
}

#[tokio::test]
async fn should_name_the_scratches_that_had_the_first_line_of_their_text_and_leave_the_text() {
    let data = tempfile::tempdir().unwrap();
    write(data.path(), "projects.json", &projects());
    let items = [
        item(11, "scratch", "One leader.", json!({})),
        item(12, "note", "Holidays", json!({})),
        item(13, "scratch", "One leader.", json!({})),
    ];
    write(
        data.path(),
        &of_workspace(),
        &json!({"version": 1, "items": items, "links": []}),
    );
    let records = Records::new(data.path());

    let mine = records.list_workspaces().await.unwrap()[0].id;
    let mut titles = Vec::new();
    for workspace in [mine, id(WORKSPACE)] {
        let items = records.list_items(workspace, None).await.unwrap();
        titles.extend(items.iter().map(|item| item.title.as_str().to_owned()));
    }
    assert_eq!(titles, ["scratch1", "scratch2", "Holidays"]);
    let first = records.read_item(mine, None, id(11)).await.unwrap();
    assert_eq!(json!(first.details.content)["text"], "One leader.");
}
