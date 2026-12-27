//! The folders that are linked to a project, and the files in them, on a real disk.

use std::fs;
use std::path::Path;

use serde_json::{from_value, json};
use strander_core::code::{Code, CodeError, FileText, LARGEST_FILE, MOST_ENTRIES, Stamp, Way};
use strander_core::records::{Codebase, CodebaseFolder, MOST_CODEBASES, RecordError, Records};
use strander_core::values::{Id, Line};

const WORKSPACE: usize = 0xa1;
const PROJECT: usize = 0xb1;
const OTHER: usize = 0xb2;

fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}

async fn records() -> (tempfile::TempDir, Records) {
    let folder = tempfile::tempdir().unwrap();
    let records = Records::new(folder.path());
    let name = Line::parse("Acme").unwrap();
    (records.create_workspace(id(WORKSPACE), name).await).unwrap();
    for project in [PROJECT, OTHER] {
        let details = from_value(json!({"name": "Checkout", "description": ""})).unwrap();
        (records
            .create_project(id(WORKSPACE), id(project), details)
            .await)
            .unwrap();
    }
    (folder, records)
}

fn chosen(folder: &Path) -> CodebaseFolder {
    CodebaseFolder::choose(folder, Path::new("/nowhere"), &[]).unwrap()
}

/// A codebase on the disk, and what leads to its files.
fn code() -> (tempfile::TempDir, Code) {
    let folder = tempfile::tempdir().unwrap();
    let code = Code::new(chosen(folder.path()).as_path());
    (folder, code)
}

fn way(text: &str) -> Way {
    Way::parse(text).unwrap()
}

fn text(text: &str) -> FileText {
    from_value(json!(text)).unwrap()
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
    let choose = |folder: &Path| CodebaseFolder::choose(folder, &home, &own);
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

#[tokio::test]
async fn should_list_folders_first_and_leave_out_what_is_of_git() {
    let (disk, code) = code();
    for folder in ["src/shop", "docs", ".git", ".github"] {
        fs::create_dir_all(disk.path().join(folder)).unwrap();
    }
    for file in [
        "README.md",
        "build.gradle",
        ".gitignore",
        ".DS_Store",
        "src/A.java",
    ] {
        fs::write(disk.path().join(file), "").unwrap();
    }

    let listed = code
        .list(vec![way(""), way("gone"), way("README.md"), way("src")])
        .await;

    let listed = listed.unwrap().into_iter().map(|folder| {
        let names = folder.entries.into_iter().map(|entry| {
            let slash = if entry.is_folder { "/" } else { "" };
            entry.name + slash
        });
        (folder.path, names.collect::<Vec<_>>().join(" "))
    });
    assert_eq!(
        listed.collect::<Vec<_>>(),
        [
            (
                way(""),
                ".github/ docs/ src/ .gitignore build.gradle README.md".into()
            ),
            (way("src"), "shop/ A.java".into()),
        ]
    );
}

#[tokio::test]
async fn should_list_folders_with_nothing_but_a_folder_in_them_as_one() {
    let (disk, code) = code();
    for folder in [
        "app/src/main/java/com/acme/shop/price",
        "app/src/main/java/com/acme/shop/basket",
        "app/src/main/resources/db/migration",
        "app/src/test/kotlin/com/acme",
        "empty/folder",
        "nested/repository/.git",
        "nested/repository/src",
    ] {
        fs::create_dir_all(disk.path().join(folder)).unwrap();
    }
    fs::write(disk.path().join("empty/.DS_Store"), "").unwrap();

    let ways = [
        "",
        "app/src",
        "app/src/main",
        "app/src/main/java",
        "app/src/main/java/com/acme/shop",
    ];
    let listed = code.list(ways.map(way).to_vec()).await.unwrap();

    let names = listed.into_iter().map(|folder| {
        let names = folder.entries.into_iter().map(|entry| {
            let kind = if entry.is_package { " (package)" } else { "" };
            entry.name + kind
        });
        names.collect::<Vec<_>>()
    });
    assert_eq!(
        names.collect::<Vec<_>>(),
        [
            vec!["app/src", "empty/folder", "nested/repository"],
            // The folder that packages are in stays by itself.
            vec!["main", "test/kotlin"],
            vec!["java", "resources/db/migration"],
            vec!["com/acme/shop (package)"],
            vec!["basket (package)", "price (package)"],
        ]
    );
}

#[tokio::test]
async fn should_say_that_a_folder_has_more_than_is_listed() {
    let (disk, code) = code();
    for number in 0..=MOST_ENTRIES {
        fs::write(disk.path().join(number.to_string()), "").unwrap();
    }

    let listed = code.list(vec![way("")]).await.unwrap().remove(0);

    assert!(listed.is_cut);
    assert_eq!(listed.entries.len(), MOST_ENTRIES);
}

#[tokio::test]
async fn should_write_a_file_only_on_the_state_that_was_read() {
    let (disk, code) = code();
    let path = disk.path().join("main.rs");
    fs::write(&path, "fn main() {}\n").unwrap();
    let read = |known| code.read(way("main.rs"), known);

    let first = read(None).await.unwrap().unwrap();
    assert_eq!(first.text, "fn main() {}\n");
    assert!(first.can_write);
    assert_eq!(read(Some(first.stamp.clone())).await, Ok(None));

    let write = |stamp: &Stamp, new| code.write(way("main.rs"), stamp.clone(), text(new));
    let second = write(&first.stamp, "fn main() { }\n").await.unwrap();
    assert_eq!(fs::read_to_string(&path).unwrap(), "fn main() { }\n");
    assert_eq!(read(Some(second.clone())).await, Ok(None));

    fs::write(&path, "// by another program\n").unwrap();
    assert_eq!(write(&second, "mine").await, Err(CodeError::Changed));
    assert_eq!(
        fs::read_to_string(&path).unwrap(),
        "// by another program\n"
    );
    assert_eq!(
        fs::read_dir(disk.path()).unwrap().count(),
        1,
        "nothing else is left behind"
    );

    fs::remove_file(&path).unwrap();
    assert_eq!(write(&second, "mine").await, Err(CodeError::NotFound));
    assert!(!path.exists());
}

#[tokio::test]
async fn should_keep_the_line_ends_and_the_mark_of_a_file() {
    let (disk, code) = code();
    let path = disk.path().join("a.txt");
    fs::write(&path, "\u{feff}one\r\ntwo\r\n").unwrap();

    let file = code.read(way("a.txt"), None).await.unwrap().unwrap();
    assert_eq!(file.text, "one\ntwo\n");
    (code.write(way("a.txt"), file.stamp, text("one\n2\n")).await).unwrap();
    assert_eq!(fs::read(&path).unwrap(), "\u{feff}one\r\n2\r\n".as_bytes());

    fs::write(&path, "one\r\ntwo\nthree\r").unwrap();
    let mixed = code.read(way("a.txt"), None).await.unwrap().unwrap();
    assert_eq!(mixed.text, "one\ntwo\nthree\n");
    assert!(!mixed.can_write);
    let written = code.write(way("a.txt"), mixed.stamp, text("one")).await;
    assert_eq!(written, Err(CodeError::ReadOnly));
    assert_eq!(fs::read(&path).unwrap(), b"one\r\ntwo\nthree\r");
}

#[tokio::test]
async fn should_refuse_what_is_no_text_or_is_too_large() {
    let (disk, code) = code();
    let large = vec![b'a'; usize::try_from(LARGEST_FILE).unwrap() + 1];
    for (name, bytes) in [
        ("zero", b"a\0b".as_slice()),
        ("latin", b"\xe4"),
        ("large", &large),
        ("largest", &large[1..]),
    ] {
        fs::write(disk.path().join(name), bytes).unwrap();
    }
    fs::create_dir(disk.path().join("folder")).unwrap();
    let read = async |name| code.read(way(name), None).await.map(|_| ());

    assert_eq!(read("zero").await, Err(CodeError::NoText));
    assert_eq!(read("latin").await, Err(CodeError::NoText));
    assert_eq!(read("folder").await, Err(CodeError::NoText));
    assert_eq!(read("large").await, Err(CodeError::TooLarge));
    assert_eq!(read("largest").await, Ok(()));
    assert_eq!(read("gone").await, Err(CodeError::NotFound));
    for refused in ["a\r\nb", "a\0b"] {
        assert!(from_value::<FileText>(json!(refused)).is_err());
    }
}

#[cfg(unix)]
#[tokio::test]
async fn should_never_follow_a_link_out_of_the_codebase_or_into_git() {
    use std::os::unix::fs::symlink;

    let elsewhere = tempfile::tempdir().unwrap();
    fs::write(elsewhere.path().join("secret"), "secret").unwrap();
    let (disk, code) = code();
    let at = |name: &str| disk.path().join(name);
    fs::create_dir_all(at(".git/hooks")).unwrap();
    fs::write(at(".git/config"), "[core]").unwrap();
    fs::write(at("real.txt"), "real").unwrap();
    symlink(elsewhere.path(), at("folder")).unwrap();
    symlink(elsewhere.path().join("secret"), at("file")).unwrap();
    symlink(at(".git"), at("git")).unwrap();
    symlink(at(".git/config"), at("config")).unwrap();
    symlink("real.txt", at("link.txt")).unwrap();
    fs::create_dir(at("only")).unwrap();
    symlink(elsewhere.path(), at("only/link")).unwrap();

    for out in ["file", "folder/secret", "git/config", "config"] {
        let read = code.read(way(out), None).await;
        assert_eq!(read, Err(CodeError::Outside), "{out}");
        let written = code
            .write(way(out), from_value(json!("")).unwrap(), text("mine"))
            .await;
        assert_eq!(written, Err(CodeError::Outside), "{out}");
    }
    let listed = code.list(vec![way("folder"), way("git")]).await;
    assert_eq!(listed, Ok(vec![]));
    let root = code.list(vec![way("")]).await.unwrap().remove(0);
    let names: Vec<_> = root.entries.iter().map(|entry| &*entry.name).collect();
    assert!(names.contains(&"only"), "a link is not followed: {names:?}");

    let real = code.read(way("link.txt"), None).await.unwrap().unwrap();
    (code.write(way("link.txt"), real.stamp, text("new")).await).unwrap();
    assert!(at("link.txt").is_symlink(), "the link stays one");
    assert_eq!(fs::read_to_string(at("real.txt")).unwrap(), "new");
}

#[cfg(unix)]
#[tokio::test]
async fn should_refuse_a_codebase_whose_folder_is_gone_or_became_a_link() {
    let (disk, code) = code();
    let elsewhere = tempfile::tempdir().unwrap();
    let path = disk.path().to_owned();
    disk.close().unwrap();
    let list = async || code.list(vec![way("")]).await;
    assert_eq!(list().await, Err(CodeError::CodebaseMissing));

    std::os::unix::fs::symlink(elsewhere.path(), &path).unwrap();
    assert_eq!(list().await, Err(CodeError::CodebaseMissing));
    fs::remove_file(path).unwrap();
}

#[cfg(unix)]
#[tokio::test]
async fn should_keep_the_rights_of_a_file_and_write_none_that_is_locked() {
    use std::os::unix::fs::PermissionsExt;

    let (disk, code) = code();
    let path = disk.path().join("run.sh");
    let set = |mode| fs::set_permissions(&path, fs::Permissions::from_mode(mode)).unwrap();
    fs::write(&path, "echo").unwrap();
    set(0o755);

    let file = code.read(way("run.sh"), None).await.unwrap().unwrap();
    let stamp = (code.write(way("run.sh"), file.stamp, text("echo 1")).await).unwrap();
    assert_eq!(
        fs::metadata(&path).unwrap().permissions().mode() & 0o777,
        0o755
    );

    set(0o444);
    let locked = code.read(way("run.sh"), None).await.unwrap().unwrap();
    assert!(!locked.can_write);
    let written = code.write(way("run.sh"), stamp, text("echo 2")).await;
    assert_eq!(written, Err(CodeError::ReadOnly));
}
