use std::fs;
use std::path::Path;

use serde_json::{from_value, json};
use strander_core::code::files::{
    Code, CodeError, FoundLine, LARGEST_FILE, MOST_FOUND_FILES, MOST_FOUND_LINES, Marked, Sought,
};

use super::{code, way};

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
