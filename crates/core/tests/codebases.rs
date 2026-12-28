//! The folders that are linked to a project, and the files in them, on a real disk.

use std::fs;
use std::path::Path;

use serde_json::{from_value, json};
use strander_core::code::{
    Code, CodeError, FileText, FoundLine, LARGEST_FILE, MOST_ENTRIES, MOST_FOUND_FILES,
    MOST_FOUND_LINES, Marked, Sought, Stamp, Way,
};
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

#[tokio::test]
async fn should_create_files_and_folders_where_nothing_is_and_leave_the_rest_as_it_was() {
    let (disk, code) = code();
    let at = |name: &str| disk.path().join(name);
    fs::write(at("README.md"), "# Shop").unwrap();
    let create = |name: &str, is_folder| code.create(way(name), is_folder);

    assert_eq!(create("main.rs", false).await, Ok(()));
    assert_eq!(create("src/shop/price.rs", false).await, Ok(()));
    assert_eq!(create("src/empty", true).await, Ok(()));
    assert_eq!(create("docs/api/v1", true).await, Ok(()));
    assert_eq!(fs::read(at("main.rs")).unwrap(), b"");
    assert!(at("src/shop/price.rs").is_file());
    assert!(at("src/empty").is_dir() && at("docs/api/v1").is_dir());

    for there in ["README.md", "README.md/more", "src", ""] {
        for is_folder in [false, true] {
            let refused = create(there, is_folder).await;
            assert_eq!(refused, Err(CodeError::Exists), "{there:?}");
        }
    }
    assert_eq!(fs::read_to_string(at("README.md")).unwrap(), "# Shop");

    let too_long = format!("new/folders/{}", "a".repeat(300));
    assert_eq!(create(&too_long, false).await, Err(CodeError::BadName));
    assert!(!at("new").exists(), "a failure leaves no folders behind");
}

#[tokio::test]
async fn should_rename_a_file_or_a_folder_and_never_over_another_one() {
    let (disk, code) = code();
    let at = |name: &str| disk.path().join(name);
    fs::create_dir_all(at("src/shop")).unwrap();
    fs::write(at("src/shop/price.rs"), "price").unwrap();
    fs::write(at("src/main.rs"), "main").unwrap();
    let rename = |from: &str, name: &str| code.rename(way(from), way(name));

    assert_eq!(rename("src/shop/price.rs", "cost.rs").await, Ok(()));
    assert_eq!(rename("src/shop", "store").await, Ok(()));
    assert_eq!(rename("src/main.rs", "main.rs").await, Ok(()));
    assert_eq!(fs::read(at("src/store/cost.rs")).unwrap(), b"price");
    assert_eq!(rename("src/main.rs", "Main.rs").await, Ok(()));
    let names = code.list(vec![way("src")]).await.unwrap().remove(0).entries;
    assert!(names.iter().any(|entry| entry.name == "Main.rs"));

    fs::create_dir(at("src/empty")).unwrap();
    for (from, name, refusal) in [
        ("src/Main.rs", "store", CodeError::Exists),
        ("src/store", "Main.rs", CodeError::Exists),
        ("src/store", "empty", CodeError::Exists),
        ("src/Main.rs", "store/main.rs", CodeError::BadName),
        ("src/Main.rs", "", CodeError::BadName),
        ("src/gone.rs", "here.rs", CodeError::NotFound),
        ("", "other", CodeError::Outside),
    ] {
        assert_eq!(rename(from, name).await, Err(refusal), "{from:?} {name:?}");
    }
    assert_eq!(fs::read(at("src/Main.rs")).unwrap(), b"main");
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
    symlink(elsewhere.path().join("new"), at("dangling")).unwrap();
    for (out, refusal) in [
        ("folder/new", CodeError::Outside),
        ("folder/new/file", CodeError::Outside),
        ("git/new", CodeError::Outside),
        ("dangling", CodeError::Exists),
        ("dangling/file", CodeError::Exists),
    ] {
        for is_folder in [false, true] {
            let created = code.create(way(out), is_folder).await;
            assert_eq!(created.as_ref(), Err(&refusal), "{out}");
        }
    }
    for out in ["folder/secret", "git/config"] {
        let place = code.place_of_entry(way(out)).await;
        assert_eq!(place, Err(CodeError::Outside), "{out}");
        let renamed = code.rename(way(out), way("mine")).await;
        assert_eq!(renamed, Err(CodeError::Outside), "{out}");
    }
    let link = code.place_of_entry(way("file")).await.unwrap();
    assert!(link.is_symlink(), "the link itself is deleted: {link:?}");
    assert_eq!(code.rename(way("file"), way("other")).await, Ok(()));
    assert!(at("other").is_symlink() && elsewhere.path().join("secret").is_file());
    assert_eq!(elsewhere.path().read_dir().unwrap().count(), 1);
    assert!(!at(".git/new").exists());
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

fn sought(text: &str) -> Sought {
    from_value(json!(text)).unwrap()
}

/// The ways of the files with a name that fits, and the lines with a text as `way:number`.
async fn names(code: &Code, text: &str) -> Vec<String> {
    let found = code.find_files(sought(text)).await.unwrap();
    assert!(!found.is_cut);
    (found.files.iter())
        .map(|file| file.path.as_str().to_owned())
        .collect()
}

async fn places(code: &Code, text: &str) -> Vec<String> {
    let found = code.find_lines(sought(text)).await.unwrap();
    assert!(!found.is_cut);
    (found.lines.iter())
        .map(|line| format!("{}:{}", line.path.as_str(), line.line))
        .collect()
}

fn write(folder: &Path, way: &str, text: impl AsRef<[u8]>) {
    let path = folder.join(way);
    fs::create_dir_all(path.parent().unwrap()).unwrap();
    fs::write(path, text).unwrap();
}

#[tokio::test]
async fn should_find_the_lines_with_a_text_as_the_editor_counts_them() {
    let (disk, code) = code();
    let folder = disk.path();
    write(folder, "b.txt", "none\n\tprice\nPRICE of a.b\n");
    write(folder, "a/windows.txt", "\u{feff}one\r\ntwo price\r\n");
    write(folder, "a/old.txt", "one\rtwo price\r");
    write(folder, ".github/hidden.yml", "price: 1");
    write(folder, "empty.txt", "");
    write(folder, "image.png", b"price\0");
    write(folder, "latin.txt", b"price \xe9");
    write(
        folder,
        "large.txt",
        "price ".repeat(usize::try_from(LARGEST_FILE).unwrap() / 6 + 1),
    );

    assert_eq!(
        places(&code, "price").await,
        [
            ".github/hidden.yml:1",
            "a/old.txt:2",
            "a/windows.txt:2",
            "b.txt:2",
            "b.txt:3"
        ]
    );
    // It is a text and no pattern, and blanks count.
    assert_eq!(places(&code, "a.b").await, ["b.txt:3"]);
    assert!(places(&code, "a.*b").await.is_empty());
    assert_eq!(places(&code, "o price").await.len(), 2);
    assert!(places(&code, "price  ").await.is_empty());
}

#[tokio::test]
async fn should_show_where_a_text_is_in_a_line_and_only_a_part_of_a_long_one() {
    let (disk, code) = code();
    write(disk.path(), "short", "\t\t😀 Price, price\n");
    write(
        disk.path(),
        "long",
        format!("{}é price{}", "x".repeat(1_000), "y".repeat(1_000)),
    );

    let found = code.find_lines(sought("price")).await.unwrap().lines;

    let [long, short] = found.as_slice() else {
        panic!("{found:?}");
    };
    assert_eq!(
        *short,
        FoundLine {
            path: way("short"),
            line: 1,
            at: Marked(5, 10),
            text: "😀 Price, price".to_owned(),
            marks: vec![Marked(3, 8), Marked(10, 15)],
        }
    );
    assert_eq!(long.at, Marked(1_002, 1_007));
    assert_eq!(long.marks, [Marked(61, 66)]);
    assert!(long.text.starts_with("…x") && long.text.ends_with("y…"));
    assert_eq!(long.text.chars().count(), 242);
}

#[tokio::test]
async fn should_look_through_no_file_that_the_codebase_ignores() {
    let (disk, code) = code();
    let folder = disk.path();
    write(
        folder,
        ".gitignore",
        "/target/\n*.log\n!kept.log\n[broken\n",
    );
    write(folder, "target/price.rs", "price");
    write(folder, "src/target/price.rs", "price");
    write(folder, "src/price.log", "price");
    write(folder, "src/kept.log", "price");
    write(folder, "web/.gitignore", "price.js\n!*.log\n");
    write(folder, "web/price.js", "price");
    write(folder, "web/price.log", "price");

    let expected = ["src/kept.log:1", "src/target/price.rs:1", "web/price.log:1"];
    let mut found = places(&code, "price").await;
    found.retain(|place| !place.contains(".gitignore"));
    assert_eq!(found, expected);
    assert_eq!(
        names(&code, "price").await,
        ["src/target/price.rs", "web/price.log"]
    );
}

#[tokio::test]
#[cfg(unix)]
async fn should_search_nothing_outside_the_codebase_nor_in_git() {
    let (disk, code) = code();
    let folder = disk.path();
    let elsewhere = tempfile::tempdir().unwrap();
    write(elsewhere.path(), "secret.txt", "price");
    write(elsewhere.path(), "rules", "*.txt\n");
    write(folder, "own.txt", "price");
    for git in [".git", ".GIT", "vendor/.git"] {
        write(folder, &format!("{git}/secret.txt"), "price");
    }
    let link = |to: &Path, way: &str| std::os::unix::fs::symlink(to, folder.join(way)).unwrap();
    link(elsewhere.path(), "folder");
    link(&elsewhere.path().join("secret.txt"), "file.txt");
    link(&elsewhere.path().join("rules"), ".gitignore");
    link(folder, "loop");
    // To open a pipe would wait for ever.
    make_pipe(&folder.join("pipe.txt"));

    assert_eq!(places(&code, "price").await, ["own.txt:1"]);
    assert_eq!(names(&code, "txt").await, ["own.txt"]);
}

#[cfg(unix)]
fn make_pipe(path: &Path) {
    let made = std::process::Command::new("mkfifo").arg(path).status();
    assert!(made.unwrap().success());
}

#[tokio::test]
async fn should_say_when_there_is_more_than_it_gives_and_always_give_the_same() {
    let (disk, code) = code();
    for number in 0..150 {
        write(
            disk.path(),
            &format!("{:02}/price{number:03}", number % 7),
            "price\n".repeat(3),
        );
    }

    let files = code.find_files(sought("price")).await.unwrap();
    assert!(files.is_cut);
    assert_eq!(files.files.len(), MOST_FOUND_FILES);
    let lines = code.find_lines(sought("price")).await.unwrap();
    assert!(lines.is_cut);
    assert_eq!(lines.lines.len(), MOST_FOUND_LINES);
    assert!((lines.lines).is_sorted_by_key(|line| (line.path.as_str().to_owned(), line.line)));
    for _ in 0..5 {
        assert_eq!(code.find_lines(sought("price")).await.as_ref(), Ok(&lines));
    }
}

#[tokio::test]
async fn should_search_no_folder_that_is_gone() {
    let (disk, code) = code();
    drop(disk);

    let missing = Err(CodeError::CodebaseMissing);
    assert_eq!(code.find_files(sought("a")).await.map(|_| ()), missing);
    let missing = Err(CodeError::CodebaseMissing);
    assert_eq!(code.find_lines(sought("a")).await.map(|_| ()), missing);
}

#[test]
fn should_look_only_for_a_part_of_one_line() {
    for other in ["", "  \t", "a\nb", "a\0", &"a".repeat(201)] {
        assert!(from_value::<Sought>(json!(other)).is_err(), "{other:?}");
    }
}
