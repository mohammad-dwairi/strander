use std::fs;
use std::os::unix::fs::{PermissionsExt, symlink};
use std::path::Path;

use strander_core::code::files::{Code, CodeError, CopyName, Moved};

use super::{code, way};

/// Every file and folder in one, with what stands in the files.
fn tree(folder: &Path) -> Vec<String> {
    let mut all: Vec<_> = folder
        .read_dir()
        .unwrap()
        .flat_map(|entry| {
            let entry = entry.unwrap();
            let name = entry.file_name().into_string().unwrap();
            if entry.file_type().unwrap().is_dir() {
                let inside = tree(&entry.path());
                let inside = inside.into_iter().map(|own| format!("{name}/{own}"));
                std::iter::once(format!("{name}/")).chain(inside).collect()
            } else {
                let text = fs::read_to_string(entry.path()).unwrap_or_default();
                vec![format!("{name}: {text}")]
            }
        })
        .collect();
    all.sort();
    all
}

#[tokio::test]
async fn should_move_into_another_folder_and_never_over_what_is_there() {
    let (disk, one) = code();
    let (other_disk, other) = code();
    fs::create_dir_all(disk.path().join("2027/offers")).unwrap();
    for (file, text) in [("Plan.txt", "plan"), ("2027/offers/A.txt", "a")] {
        fs::write(disk.path().join(file), text).unwrap();
    }
    fs::write(other_disk.path().join("Plan.txt"), "other").unwrap();
    let go = |from: &str, to, into: &str| one.move_to(way(from), to, way(into));

    assert_eq!(
        go("Plan.txt", &one, "2027").await,
        Ok(Moved::To(way("2027/Plan.txt")))
    );
    assert_eq!(
        go("2027/Plan.txt", &one, "2027").await,
        Ok(Moved::To(way("2027/Plan.txt"))),
        "it is there already"
    );
    assert_eq!(
        go("2027/Plan.txt", &other, "").await,
        Err(CodeError::Exists)
    );
    assert_eq!(
        go("2027/offers", &other, "").await,
        Ok(Moved::To(way("offers")))
    );
    for into in ["2027", "2027/gone", "2027/Plan.txt"] {
        assert!(go("2027", &one, into).await.is_err(), "{into}");
    }
    assert_eq!(go("2027", &one, "2027").await, Err(CodeError::InItself));
    assert_eq!(go("", &other, "").await, Err(CodeError::Outside));
    assert_eq!(go("gone", &other, "").await, Err(CodeError::NotFound));

    assert_eq!(tree(disk.path()), ["2027/", "2027/Plan.txt: plan"]);
    assert_eq!(
        tree(other_disk.path()),
        ["Plan.txt: other", "offers/", "offers/A.txt: a"]
    );
}

#[tokio::test]
async fn should_copy_all_of_a_folder_under_a_name_that_is_free() {
    let (disk, one) = code();
    let (other_disk, other) = code();
    fs::create_dir_all(disk.path().join("offers/old")).unwrap();
    fs::write(disk.path().join("offers/old/A.txt"), "a").unwrap();
    symlink("A.txt", disk.path().join("offers/old/link")).unwrap();
    fs::write(disk.path().join("run.sh"), "go").unwrap();
    let rights = fs::Permissions::from_mode(0o750);
    fs::set_permissions(disk.path().join("run.sh"), rights.clone()).unwrap();
    fs::set_permissions(disk.path().join("offers"), rights).unwrap();
    let copy = |from: &str, to, into: &str, name| one.copy_to(way(from), to, way(into), name);

    for name in ["offers", "offers copy", "offers copy 2"] {
        let there = copy("offers", &other, "", CopyName::Free).await;
        assert_eq!(there, Ok(way(name)));
        let there = other_disk.path().join(name);
        assert_eq!(tree(&there), ["old/", "old/A.txt: a", "old/link: a"]);
        assert_eq!(
            there.metadata().unwrap().permissions().mode() & 0o777,
            0o750
        );
        let link = there.join("old/link").read_link().unwrap();
        assert_eq!(link, Path::new("A.txt"));
    }
    let beside = copy("run.sh", &one, "", CopyName::Free).await;
    assert_eq!(beside, Ok(way("run copy.sh")));
    let copied = disk.path().join("run copy.sh").metadata().unwrap();
    assert_eq!(copied.permissions().mode() & 0o777, 0o750);

    let taken = copy("offers", &other, "", CopyName::Same).await;
    assert_eq!(taken, Err(CodeError::Exists));
    let in_itself = copy("offers", &one, "offers/old", CopyName::Free).await;
    assert_eq!(in_itself, Err(CodeError::InItself));
}

#[tokio::test]
async fn should_copy_nothing_of_a_folder_that_cannot_be_copied_whole() {
    let (disk, one) = code();
    let (other_disk, other) = code();
    fs::create_dir_all(disk.path().join("shop/.git/hooks")).unwrap();
    fs::write(disk.path().join("shop/a.rs"), "a").unwrap();
    fs::create_dir(disk.path().join("pipes")).unwrap();
    let pipe = disk.path().join("pipes/pipe");
    let made = std::process::Command::new("mkfifo").arg(pipe).status();
    assert!(made.unwrap().success());

    for (name, error) in [
        ("shop", CodeError::HasGit),
        ("pipes", CodeError::NotAllowed),
    ] {
        let copied = one.copy_to(way(name), &other, way(""), CopyName::Free);
        assert_eq!(copied.await, Err(error));
    }

    assert_eq!(tree(other_disk.path()), [""; 0]);
}

#[tokio::test]
async fn should_neither_move_nor_copy_out_of_the_folders_by_a_link() {
    let (disk, one) = code();
    let outside = tempfile::tempdir().unwrap();
    fs::write(outside.path().join("secret"), "secret").unwrap();
    symlink(outside.path(), disk.path().join("out")).unwrap();
    fs::write(disk.path().join("a.txt"), "a").unwrap();

    let into = one.move_to(way("a.txt"), &one, way("out")).await;
    assert_eq!(into, Err(CodeError::Outside));
    for (from, to) in [("out/secret", ""), ("a.txt", "out")] {
        let copied = one.copy_to(way(from), &one, way(to), CopyName::Free);
        assert_eq!(copied.await, Err(CodeError::Outside));
    }
    // The link itself can be copied, and what it leads to is not.
    let link = one.copy_to(way("out"), &one, way(""), CopyName::Free).await;
    assert_eq!(link, Ok(way("out copy")));
    let link = disk.path().join("out copy");
    assert!(link.symlink_metadata().unwrap().is_symlink());
}

#[tokio::test]
async fn should_give_the_way_in_the_folder_that_it_was_to_go_into() {
    let (disk, whole) = code();
    fs::create_dir(disk.path().join("offers")).unwrap();
    fs::write(disk.path().join("offers/A.txt"), "a").unwrap();
    let inner = Code::new(&disk.path().join("offers").canonicalize().unwrap());

    let moved = whole.move_to(way("offers/A.txt"), &inner, way("")).await;

    assert_eq!(moved, Ok(Moved::To(way("A.txt"))), "it is there already");
}

#[tokio::test]
async fn should_leave_nothing_of_a_copy_that_failed_after_a_folder_that_nobody_may_write() {
    let (disk, one) = code();
    let (other_disk, other) = code();
    for folder in ["shop/a", "shop/b/.git", "whole/a"] {
        fs::create_dir_all(disk.path().join(folder)).unwrap();
    }
    let locked = fs::Permissions::from_mode(0o555);
    for folder in ["shop/a", "whole/a"] {
        fs::write(disk.path().join(folder).join("A.txt"), "a").unwrap();
        fs::set_permissions(disk.path().join(folder), locked.clone()).unwrap();
    }
    let copy = |name| one.copy_to(way(name), &other, way(""), CopyName::Free);

    assert_eq!(copy("shop").await, Err(CodeError::HasGit));
    assert_eq!(tree(other_disk.path()), [""; 0]);
    assert_eq!(copy("whole").await, Ok(way("whole")));
    let copied = other_disk.path().join("whole/a");
    assert_eq!(
        copied.metadata().unwrap().permissions().mode() & 0o777,
        0o555
    );

    // The folders for the test are thrown away with it.
    for folder in [
        copied,
        disk.path().join("shop/a"),
        disk.path().join("whole/a"),
    ] {
        fs::set_permissions(folder, fs::Permissions::from_mode(0o755)).unwrap();
    }
}
