//! The ordinary folders that are linked to a project.

use std::fs;

use strander_core::records::{MOST_LINKED_FOLDERS, RecordError, Records};

use super::codebases::{OTHER, PROJECT, WORKSPACE, chosen, records};
use crate::support::id;

#[tokio::test]
async fn should_keep_the_linked_folders_of_each_project_until_they_are_taken_out() {
    let (data, records) = records().await;
    let (workspace, project, other) = (id(WORKSPACE), id(PROJECT), id(OTHER));
    let on_disk = tempfile::tempdir().unwrap();
    let folder = chosen(on_disk.path());
    let link =
        |project, number| records.link_folder(workspace, project, id(number), folder.clone());

    let first = link(project, 1).await.unwrap();
    assert_eq!(link(project, 1).await.as_ref(), Ok(&first));
    assert_eq!(link(project, 2).await, Err(RecordError::CodebaseLinked));
    assert_eq!(link(other, 1).await, Err(RecordError::LinkedFolderNotFound));
    link(other, 2).await.unwrap();

    let records = Records::new(data.path());
    let list = |project| records.list_linked_folders(workspace, project);
    assert_eq!(list(project).await, Ok(vec![first.clone()]));
    assert_eq!(
        records.read_linked_folder(workspace, project, id(2)).await,
        Err(RecordError::LinkedFolderNotFound),
        "it is another project's"
    );
    (records.unlink_folder(workspace, project, id(2)).await).unwrap();
    assert_eq!(list(other).await.unwrap().len(), 1);
    (records.unlink_folder(workspace, project, id(1)).await).unwrap();
    assert_eq!(list(project).await, Ok(vec![]));
    (records.delete_project(workspace, other, 1).await).unwrap();
    assert!(on_disk.path().is_dir(), "the folder is not Strander's");
}

#[tokio::test]
async fn should_keep_linked_folders_and_codebases_apart() {
    let (_data, records) = records().await;
    let (workspace, project) = (id(WORKSPACE), id(PROJECT));
    let on_disk = tempfile::tempdir().unwrap();
    let (code, photos) = (on_disk.path().join("code"), on_disk.path().join("photos"));
    for folder in [&code, &photos] {
        fs::create_dir(folder).unwrap();
    }
    let (code, photos) = (chosen(&code), chosen(&photos));
    (records
        .link_codebase(workspace, project, id(1), code.clone())
        .await)
        .unwrap();
    (records
        .link_folder(workspace, project, id(2), photos.clone())
        .await)
        .unwrap();

    let again = records.link_folder(workspace, project, id(3), code.clone());
    assert_eq!(again.await, Err(RecordError::CodebaseLinked));
    let again = records.link_codebase(workspace, project, id(3), photos.clone());
    assert_eq!(again.await, Err(RecordError::CodebaseLinked));
    let as_codebase = records.read_codebase(workspace, project, id(2)).await;
    assert_eq!(as_codebase, Err(RecordError::CodebaseNotFound));
    let as_folder = records.read_linked_folder(workspace, project, id(1)).await;
    assert_eq!(as_folder, Err(RecordError::LinkedFolderNotFound));
    let place = |number| records.read_folder_on_mac(workspace, project, id(number));
    assert_eq!(place(1).await, Ok(code));
    assert_eq!(place(2).await, Ok(photos));
    assert_eq!(place(3).await, Err(RecordError::CodebaseNotFound));
}

#[tokio::test]
async fn should_link_only_so_many_folders() {
    let (_data, records) = records().await;
    let on_disk = tempfile::tempdir().unwrap();
    let link = async |number: usize| {
        let folder = on_disk.path().join(number.to_string());
        fs::create_dir(&folder).unwrap();
        let folder = chosen(&folder);
        (records.link_folder(id(WORKSPACE), id(PROJECT), id(number), folder)).await
    };
    for number in 1..=MOST_LINKED_FOLDERS {
        link(number).await.unwrap();
    }

    let another = link(MOST_LINKED_FOLDERS + 1).await;

    assert_eq!(another, Err(RecordError::TooManyLinkedFolders));
}
