//! Tests of the workspaces and their projects through the public functions, in a folder on the disk.

use std::fs;

use rover_core::records::{
    Colour, MOST_PROJECTS, MOST_WORKSPACES, ProjectDetails, RecordError, Records,
};
use rover_core::values::{Id, Line};
use serde_json::{Value, from_value, json};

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
async fn should_have_no_workspace_and_write_no_file_at_first() {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());

    assert_eq!(records.list_workspaces().await, Ok(vec![]));

    assert!(fs::read_dir(folder.path()).unwrap().next().is_none());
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
    let change = records.change_project(home, project, 1, details("Mine"));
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

    let changed = records.change_project(acme(), id(1), 1, details("After"));
    let changed = changed.await;
    let late = records.change_project(acme(), id(1), 1, details("Too late"));

    assert_eq!(late.await, Err(RecordError::ProjectChanged));
    assert_eq!(changed.expect("it is changed").revision, 2);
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
    let change = records.change_project(acme(), id(1), 1, details("One"));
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
    let (folder, records) = records().await;
    let created = records.create_project(acme(), id(0), details("First"));
    created.await.unwrap();
    let path = folder.path().join("projects.json");
    let mut file: Value = serde_json::from_slice(&fs::read(&path).unwrap()).unwrap();
    let first = file["projects"][0].clone();
    file["projects"] = (0..MOST_PROJECTS)
        .map(|number| {
            let mut project = first.clone();
            project["id"] = json!(id(number));
            project
        })
        .collect();
    fs::write(&path, file.to_string()).unwrap();

    let result = records.create_project(acme(), id(MOST_PROJECTS), details("Last"));

    assert_eq!(result.await, Err(RecordError::TooManyProjects));
}

#[tokio::test]
async fn should_put_the_projects_of_the_first_version_into_one_workspace() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("projects.json");
    let project = |number: usize, name: &str, measure: Value| {
        json!({
            "id": id(number), "revision": 3, "colour": "red",
            "details": {"name": name, "goal": {"statement": "Ship it", "measure": measure}},
            "createdAt": "2026-12-01T08:00:00Z", "updatedAt": "2026-12-20T08:00:00Z",
        })
    };
    let measure = json!({"start": 940.0, "current": 610.0, "target": 400.0, "unit": "ms"});
    let projects = [project(1, "One", measure), project(2, "Two", Value::Null)];
    let text = json!({"version": 1, "projects": projects}).to_string();
    fs::write(&path, &text).unwrap();
    let records = Records::new(folder.path());

    let workspaces = records.list_workspaces().await.expect("they are read");

    assert_eq!(workspaces.len(), 1);
    assert_eq!(workspaces[0].name, line("My workspace"));
    assert_eq!(fs::read_to_string(&path).unwrap(), text);
    let workspace = workspaces[0].id;
    // The first write keeps the workspace, also when the project it has the id of goes.
    let deletion = records.delete_project(workspace, id(1), 3).await;
    deletion.expect("it is deleted");
    assert_eq!(records.list_workspaces().await, Ok(workspaces));
    let left = records.list_projects(workspace).await.unwrap();
    assert_eq!(left.len(), 1);
    assert_eq!(left[0].revision, 3);
    assert_eq!(left[0].details.description.as_str(), "Ship it");
}

#[tokio::test]
async fn should_make_the_goals_of_the_second_version_descriptions() {
    let folder = tempfile::tempdir().unwrap();
    let path = folder.path().join("projects.json");
    let (created, updated) = ("2026-12-01T08:00:00Z", "2026-12-20T08:00:00Z");
    let workspace = json!({
        "id": acme(), "revision": 2, "name": "Acme", "createdAt": created, "updatedAt": updated,
    });
    let project = json!({
        "id": id(1), "workspaceId": acme(), "revision": 3, "colour": "red",
        "details": {"name": "One", "goal": "Ship it"}, "createdAt": created, "updatedAt": updated,
    });
    let text = json!({"version": 2, "workspaces": [workspace], "projects": [project]});
    fs::write(&path, text.to_string()).unwrap();
    let records = Records::new(folder.path());

    let workspaces = records.list_workspaces().await.expect("they are read");
    let projects = records.list_projects(acme()).await.expect("they are read");

    assert_eq!((workspaces.len(), workspaces[0].revision), (1, 2));
    assert_eq!((projects.len(), projects[0].revision), (1, 3));
    assert_eq!(projects[0].details.description.as_str(), "Ship it");
}

#[tokio::test]
async fn should_never_write_over_a_file_it_cannot_read() {
    let (folder, records) = records().await;
    let path = folder.path().join("projects.json");
    for (text, is_newer) in [
        (r#"{"version": 3, "workspaces": [{"name": "half"#, false),
        (r#"{"version": 3, "projects": {}}"#, false),
        (r#"{"version": 4, "projects": {}}"#, true),
    ] {
        fs::write(&path, text).unwrap();

        let result = records.create_workspace(id(1), line("New")).await;

        let error = result.unwrap_err();
        assert_eq!(error == RecordError::NewerVersion, is_newer, "{error}");
        assert_eq!(fs::read_to_string(&path).unwrap(), text);
    }
}
