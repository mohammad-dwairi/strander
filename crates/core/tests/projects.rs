//! Tests of the projects through their public functions, in a folder on the disk.

use std::fs;

use rover_core::projects::{Colour, MOST_PROJECTS, ProjectDetails, ProjectError, Projects};
use rover_core::values::Id;
use serde_json::{Value, from_value, json};

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).expect("it is an id")
}

fn details(name: &str) -> ProjectDetails {
    from_value(json!({
        "name": name,
        "goal": {
            "statement": "Checkout answers in under 400 ms",
            "measure": {"start": 940, "current": 610, "target": 400, "unit": "ms"},
        },
    }))
    .expect("the details are valid")
}

fn projects() -> (tempfile::TempDir, Projects) {
    let folder = tempfile::tempdir().expect("a temporary folder");
    let projects = Projects::new(folder.path());
    (folder, projects)
}

async fn names(projects: &Projects) -> Vec<String> {
    let list = projects.list().await.expect("the list is read");
    list.iter()
        .map(|project| project.details.name.as_str().to_owned())
        .collect()
}

#[tokio::test]
async fn should_have_no_projects_and_write_no_file_at_first() {
    let (folder, projects) = projects();

    assert_eq!(projects.list().await, Ok(vec![]));

    assert!(fs::read_dir(folder.path()).unwrap().next().is_none());
}

#[tokio::test]
async fn should_keep_a_project_for_the_next_launch() {
    let (folder, projects) = projects();

    let created = projects.create(id(1), details("Checkout speed")).await;

    let created = created.expect("it is created");
    assert_eq!(created.revision, 1);
    assert_eq!(created.details, details("Checkout speed"));
    let next_launch = Projects::new(folder.path());
    assert_eq!(next_launch.list().await, Ok(vec![created]));
}

#[tokio::test]
async fn should_create_a_project_once_however_often_it_is_asked() {
    let (_folder, projects) = projects();
    let first = projects.create(id(1), details("Checkout speed")).await;

    let second = projects.create(id(1), details("Another name")).await;

    assert_eq!(first, second);
    assert_eq!(names(&projects).await, ["Checkout speed"]);
}

#[tokio::test]
async fn should_give_each_new_project_the_rarest_colour() {
    let (_folder, projects) = projects();
    let mut colours = Vec::new();
    for number in 0..5 {
        let created = projects.create(id(number), details("A project")).await;
        colours.push(created.expect("it is created").colour);
    }
    let [teal, purple, red, blue] = [Colour::Teal, Colour::Purple, Colour::Red, Colour::Blue];
    assert_eq!(colours, [teal, purple, red, blue, teal]);

    projects.delete(id(2), 1).await.expect("it is deleted");
    let next = projects.create(id(9), details("A project")).await;

    assert_eq!(next.expect("it is created").colour, red);
}

#[tokio::test]
async fn should_change_a_project_only_at_the_revision_it_is_at() {
    let (_folder, projects) = projects();
    projects.create(id(1), details("Before")).await.unwrap();

    let changed = projects.change(id(1), 1, details("After")).await;
    let late = projects.change(id(1), 1, details("Too late")).await;

    assert_eq!(changed.expect("it is changed").revision, 2);
    assert_eq!(late, Err(ProjectError::Changed));
    assert_eq!(names(&projects).await, ["After"]);
}

#[tokio::test]
async fn should_delete_a_project_only_at_the_revision_it_is_at() {
    let (_folder, projects) = projects();
    projects.create(id(1), details("One")).await.unwrap();
    projects.create(id(2), details("Two")).await.unwrap();

    assert_eq!(projects.delete(id(1), 2).await, Err(ProjectError::Changed));
    assert_eq!(projects.delete(id(1), 1).await, Ok(()));

    assert_eq!(projects.delete(id(1), 1).await, Err(ProjectError::NotFound));
    let change = projects.change(id(1), 1, details("One")).await;
    assert_eq!(change, Err(ProjectError::NotFound));
    assert_eq!(names(&projects).await, ["Two"]);
}

#[tokio::test]
async fn should_lose_no_project_when_many_are_created_at_once() {
    let (_folder, projects) = projects();

    let tasks: Vec<_> = (0..20)
        .map(|number| {
            let projects = projects.clone();
            tokio::spawn(async move { projects.create(id(number), details("One of many")).await })
        })
        .collect();
    for task in tasks {
        task.await.unwrap().expect("it is created");
    }

    assert_eq!(names(&projects).await.len(), 20);
}

#[tokio::test]
async fn should_refuse_one_project_too_many() {
    let (folder, projects) = projects();
    projects.create(id(0), details("First")).await.unwrap();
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

    let result = projects.create(id(MOST_PROJECTS), details("Last")).await;

    assert_eq!(result, Err(ProjectError::TooMany));
}

#[tokio::test]
async fn should_never_write_over_a_file_it_cannot_read() {
    let (folder, projects) = projects();
    let path = folder.path().join("projects.json");
    for (text, is_newer) in [
        (r#"{"version": 1, "projects": [{"name": "half"#, false),
        (r#"{"version": 2, "projects": {}}"#, true),
    ] {
        fs::write(&path, text).unwrap();

        let error = projects.create(id(1), details("New")).await.unwrap_err();

        assert_eq!(error == ProjectError::NewerVersion, is_newer, "{error}");
        assert_eq!(fs::read_to_string(&path).unwrap(), text);
    }
}
