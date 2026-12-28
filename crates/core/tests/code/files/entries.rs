use std::fs;

use serde_json::{from_value, json};
use strander_core::code::files::{CodeError, FileText, LARGEST_FILE, MOST_ENTRIES, Stamp};

use super::{code, way};

fn text(text: &str) -> FileText {
    from_value(json!(text)).unwrap()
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
