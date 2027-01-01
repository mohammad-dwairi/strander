//! The folders that are linked to a project, and the files in them, on a real disk.

use std::fs;
use std::path::Path;

use serde_json::{from_value, json};
use strander_core::foundation::values::Line;
use strander_core::records::{Codebase, Colour, FolderOnMac, MOST_CODEBASES, RecordError, Records};

use crate::support::id;

pub const WORKSPACE: usize = 0xa1;
pub const PROJECT: usize = 0xb1;
pub const OTHER: usize = 0xb2;

pub async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name, None).await).unwrap();
    for project in [PROJECT, OTHER] {
        let details =
            from_value(json!({"name": "Checkout", "description": "", "instructions": ""})).unwrap();
        (records
            .create_project(id(WORKSPACE), id(project), details, Colour::Blue, None)
            .await)
            .unwrap();
    }
    (folder, records)
}

pub fn chosen(folder: &Path) -> FolderOnMac {
    FolderOnMac::choose(folder, Path::new("/nowhere"), &[]).unwrap()
}

#[tokio::test]
async fn should_keep_the_codebases_of_each_project_until_they_are_taken_out() {
    let (data, records) = records().await;
    let (workspace, project, other) = (id(WORKSPACE), id(PROJECT), id(OTHER));
    let on_disk = tempfile::tempdir().unwrap();
    let folder = chosen(on_disk.path());
    let link =
        |project, number| records.link_codebase(workspace, project, id(number), folder.clone());

    let first = link(project, 1).await.unwrap();
    assert_eq!(link(project, 1).await.as_ref(), Ok(&first));
    assert_eq!(link(project, 2).await, Err(RecordError::CodebaseLinked));
    assert_eq!(link(other, 1).await, Err(RecordError::CodebaseNotFound));
    link(other, 2).await.unwrap();

    let allowed = records.allow_worktrees(workspace, project, id(1), true);
    let first = Codebase {
        reads_worktrees: true,
        ..first
    };
    assert_eq!(allowed.await.as_ref(), Ok(&first));
    let of_other = records.allow_worktrees(workspace, project, id(2), true);
    assert_eq!(of_other.await, Err(RecordError::CodebaseNotFound));

    let records = Records::new(data.path());
    let list = |project| records.list_codebases(workspace, project);
    assert_eq!(list(project).await, Ok(vec![first.clone()]));
    assert_eq!(
        records.read_codebase(workspace, project, id(1)).await,
        Ok(first)
    );
    assert_eq!(
        records.read_codebase(workspace, project, id(2)).await,
        Err(RecordError::CodebaseNotFound),
        "it is another project's"
    );
    (records.unlink_codebase(workspace, project, id(2)).await).unwrap();
    let others = list(other).await.unwrap();
    assert!(others.len() == 1 && !others[0].reads_worktrees);
    (records.unlink_codebase(workspace, project, id(1)).await).unwrap();
    assert_eq!(list(project).await, Ok(vec![]));
    assert!(on_disk.path().is_dir(), "the folder is not Strander's");
    (records.delete_project(workspace, other, 1).await).unwrap();
}

#[tokio::test]
async fn should_link_only_so_many() {
    let (_data, records) = records().await;
    let on_disk = tempfile::tempdir().unwrap();
    let link = async |number: usize| -> Result<Codebase, RecordError> {
        let folder = on_disk.path().join(number.to_string());
        fs::create_dir(&folder).unwrap();
        let folder = chosen(&folder);
        (records.link_codebase(id(WORKSPACE), id(PROJECT), id(number), folder)).await
    };
    for number in 1..=MOST_CODEBASES {
        link(number).await.unwrap();
    }

    let another = link(MOST_CODEBASES + 1).await;

    assert_eq!(another, Err(RecordError::TooManyCodebases));
}

#[test]
fn should_refuse_a_folder_with_the_home_folder_and_those_of_strander_and_of_git() {
    let disk = tempfile::tempdir().unwrap();
    let home = disk.path().join("home");
    let data = home.join("Library/strander");
    let project = home.join("code/shop");
    for folder in [&data, &project] {
        fs::create_dir_all(folder).unwrap();
    }
    fs::write(home.join("note.txt"), "").unwrap();
    let not_yet = home.canonicalize().unwrap().join("other/data");
    let own = [data.as_path(), &not_yet];
    let choose = |folder: &Path| FolderOnMac::choose(folder, &home, &own);
    for folder in [data.join("logs"), home.join("other"), project.join(".git")] {
        fs::create_dir(folder).unwrap();
    }

    assert!(choose(&project).is_ok());
    assert!(choose(&home.join("code")).is_ok());
    for wide in [
        Path::new("/"),
        disk.path(),
        &home,
        &data,
        &data.join("logs"),
        &home.join("Library"),
        &home.join("other"),
        &project.join(".git"),
    ] {
        assert_eq!(choose(wide), Err(RecordError::CodebaseTooWide), "{wide:?}");
    }
    for none in ["nowhere", "note.txt"] {
        assert_eq!(choose(&home.join(none)), Err(RecordError::NoCodebase));
    }
}
