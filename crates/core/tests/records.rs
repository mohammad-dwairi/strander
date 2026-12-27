//! Tests of the workspaces and their projects through the public functions, in a folder on the disk.

use std::fs;

use serde_json::{from_value, json};
use strander_core::records::{
    Colour, MOST_PROJECTS, MOST_WORKSPACES, ProjectDetails, RecordError, Records,
};
use strander_core::values::{Id, Line};

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).expect("it is an id")
}

/// The workspace that [`records`] has.
fn acme() -> Id {
    id(0xacc)
}

fn line(text: &str) -> Line<80> {
    Line::parse(text).expect("it is a line")
}

fn details(name: &str) -> ProjectDetails {
    from_value(json!({"name": name, "description": "Checkout answers in under 400 ms"}))
        .expect("the details are valid")
}

/// Records with one workspace, which has no project.
async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().expect("a temporary folder");
    let records = Records::new(folder.path());
    let created = records.create_workspace(acme(), line("Acme")).await;
    created.expect("it is created");
    (folder, records)
}

async fn names(records: &Records, workspace: Id) -> Vec<String> {
    let list = records.list_projects(workspace).await;
    list.expect("the list is read")
        .iter()
        .map(|project| project.details.name.as_str().to_owned())
        .collect()
}

#[tokio::test]
async fn should_have_no_workspace_at_first() {
    let folder = tempfile::tempdir().unwrap();
    // The folder of a profile is not there before its first launch.
    let records = Records::new(&folder.path().join("profiles/new"));

    assert_eq!(records.list_workspaces().await, Ok(vec![]));
}

#[tokio::test]
async fn should_create_a_workspace_once_and_rename_it_only_at_its_revision() {
    let (_folder, records) = records().await;

    let again = records.create_workspace(acme(), line("Another")).await;
    let renamed = records.change_workspace(acme(), 1, line("Acme Labs")).await;
    let late = records.change_workspace(acme(), 1, line("Too late")).await;
    let missing = records.change_workspace(id(1), 1, line("Nothing")).await;

    assert_eq!(again.expect("it is there").name, line("Acme"));
    let renamed = renamed.expect("it is renamed");
    assert_eq!((renamed.revision, &renamed.name), (2, &line("Acme Labs")));
    assert_eq!(late, Err(RecordError::WorkspaceChanged));
    assert_eq!(missing, Err(RecordError::WorkspaceNotFound));
    assert_eq!(records.list_workspaces().await, Ok(vec![renamed]));
}

#[tokio::test]
async fn should_refuse_one_workspace_too_many() {
    let (_folder, records) = records().await;
    for number in 1..MOST_WORKSPACES {
        let created = records.create_workspace(id(number), line("One more")).await;
        created.expect("it is created");
    }

    let result = records.create_workspace(id(999), line("Last")).await;

    assert_eq!(result, Err(RecordError::TooManyWorkspaces));
}

#[tokio::test]
async fn should_keep_the_projects_of_one_workspace_from_another() {
    let (_folder, records) = records().await;
    let home = id(0xb0);
    records.create_workspace(home, line("Home")).await.unwrap();
    let project = id(1);
    let created = records.create_project(acme(), project, details("Checkout speed"));
    created.await.expect("it is created");

    let not_found = Err(RecordError::ProjectNotFound);
    let change = records.change_project(home, project, 1, details("Mine"), Colour::Red);
    assert_eq!(change.await, not_found);
    let creation = records.create_project(home, project, details("Mine"));
    assert_eq!(creation.await, not_found);
    let deletion = records.delete_project(home, project, 1).await;
    assert_eq!(deletion, Err(RecordError::ProjectNotFound));

    assert!(names(&records, home).await.is_empty());
    assert_eq!(names(&records, acme()).await, ["Checkout speed"]);
}

#[tokio::test]
async fn should_refuse_whatever_is_in_a_workspace_that_does_not_exist() {
    let (_folder, records) = records().await;
    let nowhere = id(0xb0);

    let error = RecordError::WorkspaceNotFound;
    assert_eq!(records.list_projects(nowhere).await.unwrap_err(), error);
    let creation = records.create_project(nowhere, id(1), details("Lost"));
    assert_eq!(creation.await.unwrap_err(), error);
}

#[tokio::test]
async fn should_keep_a_project_for_the_next_launch() {
    let (folder, records) = records().await;

    let created = records.create_project(acme(), id(1), details("Checkout speed"));

    let created = created.await.expect("it is created");
    assert_eq!((created.revision, created.workspace_id), (1, acme()));
    assert_eq!(created.details, details("Checkout speed"));
    let next_launch = Records::new(folder.path());
    assert_eq!(next_launch.list_projects(acme()).await, Ok(vec![created]));
}

#[tokio::test]
async fn should_create_a_project_once_however_often_it_is_asked() {
    let (_folder, records) = records().await;
    let first = records.create_project(acme(), id(1), details("Checkout speed"));
    let first = first.await;

    let second = records.create_project(acme(), id(1), details("Another name"));

    assert_eq!(first, second.await);
    assert_eq!(names(&records, acme()).await, ["Checkout speed"]);
}

#[tokio::test]
async fn should_give_each_new_project_the_rarest_colour_of_its_workspace() {
    let (_folder, records) = records().await;
    let mut colours = Vec::new();
    for number in 0..5 {
        let created = records.create_project(acme(), id(number), details("A project"));
        colours.push(created.await.expect("it is created").colour);
    }
    let [teal, purple, red, blue] = [Colour::Teal, Colour::Purple, Colour::Red, Colour::Blue];
    assert_eq!(colours, [teal, purple, red, blue, teal]);

    let deletion = records.delete_project(acme(), id(2), 1).await;
    deletion.expect("it is deleted");
    let next = records.create_project(acme(), id(9), details("A project"));
    assert_eq!(next.await.expect("it is created").colour, red);

    let home = id(0xb0);
    records.create_workspace(home, line("Home")).await.unwrap();
    let first = records.create_project(home, id(10), details("A project"));
    assert_eq!(first.await.expect("it is created").colour, teal);
}

#[tokio::test]
async fn should_change_a_project_only_at_the_revision_it_is_at() {
    let (_folder, records) = records().await;
    let created = records.create_project(acme(), id(1), details("Before"));
    created.await.unwrap();

    let changed = records.change_project(acme(), id(1), 1, details("After"), Colour::Red);
    let changed = changed.await;
    let late = records.change_project(acme(), id(1), 1, details("Too late"), Colour::Red);

    assert_eq!(late.await, Err(RecordError::ProjectChanged));
    let changed = changed.expect("it is changed");
    assert_eq!((changed.revision, changed.colour), (2, Colour::Red));
    let kept = records.list_projects(acme()).await.unwrap();
    assert_eq!(kept, [changed]);
    assert_eq!(names(&records, acme()).await, ["After"]);
}

#[tokio::test]
async fn should_delete_a_project_only_at_the_revision_it_is_at() {
    let (_folder, records) = records().await;
    for (number, name) in [(1, "One"), (2, "Two")] {
        let created = records.create_project(acme(), id(number), details(name));
        created.await.unwrap();
    }
    let delete = |revision| records.delete_project(acme(), id(1), revision);

    assert_eq!(delete(2).await, Err(RecordError::ProjectChanged));
    assert_eq!(delete(1).await, Ok(()));

    assert_eq!(delete(1).await, Err(RecordError::ProjectNotFound));
    let change = records.change_project(acme(), id(1), 1, details("One"), Colour::Red);
    assert_eq!(change.await, Err(RecordError::ProjectNotFound));
    assert_eq!(names(&records, acme()).await, ["Two"]);
}

#[tokio::test]
async fn should_lose_no_project_when_many_are_created_at_once() {
    let (_folder, records) = records().await;

    let tasks: Vec<_> = (0..20)
        .map(|number| {
            let records = records.clone();
            tokio::spawn(async move {
                let details = details("One of many");
                records.create_project(acme(), id(number), details).await
            })
        })
        .collect();
    for task in tasks {
        task.await.unwrap().expect("it is created");
    }

    assert_eq!(names(&records, acme()).await.len(), 20);
}

#[tokio::test]
async fn should_refuse_one_project_too_many() {
    let (_folder, records) = records().await;
    for number in 0..MOST_PROJECTS {
        let created = records.create_project(acme(), id(number), details("One more"));
        created.await.expect("it is created");
    }

    let result = records.create_project(acme(), id(MOST_PROJECTS), details("Last"));

    assert_eq!(result.await, Err(RecordError::TooManyProjects));
}

#[tokio::test]
async fn should_never_write_over_a_database_it_cannot_read_and_open_the_one_that_takes_its_place() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("strander.db");
    let text = "This was a database once, and now it is something else. ".repeat(99);
    fs::write(&path, &text).unwrap();
    let records = Records::new(folder.path());

    let result = records.create_workspace(acme(), line("Acme")).await;

    assert!(matches!(result, Err(RecordError::Damaged(_))), "{result:?}");
    assert_eq!(fs::read_to_string(&path).unwrap(), text);

    fs::remove_file(&path).unwrap();
    assert_eq!(records.list_workspaces().await, Ok(vec![]));
}

#[tokio::test]
async fn should_refuse_a_database_that_a_newer_strander_wrote_and_leave_it_as_it_is() {
    let (folder, records) = records().await;
    drop(records);
    let path = folder.path().join("strander.db");
    let database = rusqlite::Connection::open(&path).unwrap();
    database.pragma_update(None, "user_version", 99).unwrap();
    database.close().unwrap();
    let bytes = fs::read(&path).unwrap();

    let result = Records::new(folder.path()).list_workspaces().await;

    assert_eq!(result, Err(RecordError::NewerVersion));
    assert!(fs::read(&path).unwrap() == bytes);
}

#[tokio::test]
async fn should_refuse_a_record_that_does_not_parse_without_telling_what_it_says() {
    let (folder, records) = records().await;
    let created = records.create_project(acme(), id(1), details("Checkout speed"));
    created.await.expect("it is created");
    let database = rusqlite::Connection::open(folder.path().join("strander.db")).unwrap();
    (database.execute("UPDATE projects SET colour = 'a secret'", [])).unwrap();

    let result = records.list_projects(acme()).await;

    let Err(RecordError::Damaged(reason)) = result else {
        panic!("{result:?}");
    };
    assert!(!reason.contains("secret"), "{reason}");
}

/// As an AI session or another window's process would.
#[tokio::test]
async fn should_wait_for_another_process_and_see_what_it_wrote() {
    let (folder, records) = records().await;
    let other = Records::new(folder.path());

    let tasks: Vec<_> = (0..40)
        .map(|number| {
            let records = [&records, &other][number % 2].clone();
            tokio::spawn(async move {
                let details = details("One of many");
                records.create_project(acme(), id(number), details).await
            })
        })
        .collect();
    for task in tasks {
        task.await.unwrap().expect("it is created");
    }

    assert_eq!(names(&records, acme()).await.len(), 40);
    assert_eq!(names(&other, acme()).await.len(), 40);
}

/// A folder with what Rover kept, as it is when Rover was ended from outside: the last change is in the `-wal` file alone.
fn of_rover(records: &tempfile::TempDir) -> tempfile::TempDir {
    let folder = tempfile::tempdir().unwrap();
    for end in ["", "-wal"] {
        let (from, to) = (format!("strander.db{end}"), format!("rover.db{end}"));
        fs::copy(records.path().join(from), folder.path().join(to)).unwrap();
    }
    folder
}

#[tokio::test]
async fn should_copy_what_rover_kept_once_and_leave_it_there() {
    let (written, records) = records().await;
    let created = records.create_project(acme(), id(1), details("Checkout speed"));
    created.await.expect("it is created");
    let former = of_rover(&written);
    let main_file = fs::read(former.path().join("rover.db")).unwrap();
    assert!(!String::from_utf8_lossy(&main_file).contains("Checkout speed"));
    let folder = tempfile::tempdir().unwrap();
    let data = folder.path().join("profiles/new");

    let records = Records::new_or_from(&data, former.path());

    assert_eq!(names(&records, acme()).await, ["Checkout speed"]);
    let created = records.create_project(acme(), id(2), details("Only in Strander"));
    created.await.expect("it is created");
    let database = rusqlite::Connection::open(former.path().join("rover.db")).unwrap();
    let kept = database.query_row("SELECT count(*) FROM projects", [], |row| row.get(0));
    assert_eq!(kept, Ok(1));
    (database.execute("UPDATE projects SET name = 'Only in Rover'", [])).unwrap();
    drop(records);
    let next_launch = Records::new_or_from(&data, former.path());
    let names = names(&next_launch, acme()).await;
    assert_eq!(names.len(), 2);
    assert!(!names.contains(&"Only in Rover".to_owned()), "{names:?}");
}

#[tokio::test]
async fn should_begin_anew_without_rover_and_make_nothing_when_its_database_is_damaged() {
    let (folder, former) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
    let nothing = Records::new_or_from(&folder.path().join("a"), &former.path().join("none"));
    assert_eq!(nothing.list_workspaces().await, Ok(vec![]));
    fs::write(former.path().join("rover.db"), "no database ".repeat(99)).unwrap();

    let data = folder.path().join("b");
    let result = Records::new_or_from(&data, former.path())
        .list_workspaces()
        .await;

    assert!(matches!(result, Err(RecordError::Damaged(_))), "{result:?}");
    assert!(!data.join("strander.db").exists());
}
