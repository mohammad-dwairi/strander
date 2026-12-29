//! Tests of the app's log as the log plugin writes it, each with a logger of its own in a new folder. One
//! of them installs it for the process, which only one test here may do.

use std::fs;
use std::path::{Path, PathBuf};
use std::thread;

use log::{Level, Log, Record};
use serde_json::{Value, json};
use strander_core::foundation::config::LogLevel;
use strander_core::foundation::logging::{Masker, Secrets};
use strander_lib::logging::{builder, install};
use tauri::App;
use tauri::test::{MockRuntime, mock_builder};

/// A logger as the app makes it, writing to `folder`, with the app it was made for.
fn logger(folder: &Path, level: LogLevel, secrets: &Secrets) -> (App<MockRuntime>, Box<dyn Log>) {
    let app = mock_builder()
        .build(strander_lib::context())
        .expect("the app builds");
    let masker = Masker::new(Some(Path::new("/Users/someone")), secrets.clone());
    let (_, _, logger) = builder(folder.to_path_buf(), level, masker)
        .split(app.handle())
        .expect("the log opens");
    (app, logger)
}

fn write(logger: &dyn Log, level: Level, message: &str) {
    logger.log(
        &Record::builder()
            .level(level)
            .target("tests")
            .args(format_args!("{message}"))
            .build(),
    );
}

fn files(folder: &Path) -> Vec<PathBuf> {
    let mut files: Vec<_> = fs::read_dir(folder)
        .unwrap()
        .map(|entry| entry.unwrap().path())
        .collect();
    files.sort();
    files
}

fn text(folder: &Path) -> String {
    files(folder)
        .iter()
        .map(|file| fs::read_to_string(file).unwrap())
        .collect()
}

#[test]
fn should_never_write_a_registered_secret_a_bearer_token_or_a_signed_token() {
    let folder = tempfile::tempdir().unwrap();
    let secrets = Secrets::default();
    let (_app, logger) = logger(folder.path(), LogLevel::Info, &secrets);
    let secret = "9f8e-per-launch-token-7d6c";
    let bearer = "Zm9vYmFyYmF6cXV4";
    let signed = "eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJwZXJzb24ifQ.c2lnbmF0dXJlLWJ5dGVz";
    secrets.register(secret);

    write(&*logger, Level::Info, &format!("listening with {secret}"));
    write(
        &*logger,
        Level::Info,
        &format!("sent Authorization: Bearer {bearer}"),
    );
    write(
        &*logger,
        Level::Warn,
        &format!("the ID token {signed} expired"),
    );
    write(&*logger, Level::Info, "read /Users/someone/Library/a.json");

    let text = text(folder.path());
    for value in [secret, bearer, signed, "/Users/someone"] {
        assert!(
            !text.contains(value),
            "a value to mask reached the file:\n{text}"
        );
    }
    let messages: Vec<Value> = text
        .lines()
        .map(|line| serde_json::from_str::<Value>(line).unwrap()["message"].clone())
        .collect();
    assert_eq!(
        messages,
        [
            json!("listening with [masked]"),
            json!("sent Authorization: [masked]"),
            json!("the ID token [masked] expired"),
            json!("read ~/Library/a.json"),
        ]
    );
}

#[test]
fn should_keep_five_files_of_at_most_5_mb() {
    let folder = tempfile::tempdir().unwrap();
    let (_app, logger) = logger(folder.path(), LogLevel::Info, &Secrets::default());
    let message = "x".repeat(1_000_000);

    for _ in 0..40 {
        write(&*logger, Level::Info, &message);
    }

    let files = files(folder.path());
    assert_eq!(files.len(), 5, "{files:?}");
    for file in files {
        assert!(fs::metadata(&file).unwrap().len() <= 5_000_000, "{file:?}");
    }
}

#[test]
fn should_write_only_records_at_the_level_and_above() {
    let folder = tempfile::tempdir().unwrap();
    let (_app, logger) = logger(folder.path(), LogLevel::Warn, &Secrets::default());

    write(&*logger, Level::Info, "an info line");
    write(&*logger, Level::Warn, "a warn line");

    let text = text(folder.path());
    assert!(!text.contains("an info line"), "{text}");
    assert!(text.contains("a warn line"), "{text}");
}

#[test]
fn should_keep_the_core_to_300_lines_and_300_warnings_a_minute_in_the_app_s_log() {
    let folder = tempfile::tempdir().unwrap();
    let app = mock_builder()
        .build(strander_lib::context())
        .expect("the app builds");
    let masker = Masker::new(Some(Path::new("/Users/someone")), Secrets::default());
    install(
        app.handle(),
        folder.path().to_path_buf(),
        LogLevel::Info,
        masker,
    );

    thread::scope(|scope| {
        for _ in 0..10 {
            scope.spawn(|| (0..500).for_each(|_| log::info!("read /Users/someone/a.json")));
        }
    });
    log::warn!("a call failed");
    log::info!(target: "page", "a line of the page");

    let text = text(folder.path());
    let count = |part: &str| text.lines().filter(|line| line.contains(part)).count();
    // A line of a library in the app would take the place of one of the flood's.
    assert_eq!(count(r#""level":"INFO""#), 301, "300 and the page's own");
    assert_eq!(count("Strander drops"), 1);
    assert_eq!(count("a call failed"), 1);
    assert_eq!(count("a line of the page"), 1);
    assert_eq!(count("/Users/someone"), 0);
}

#[test]
fn should_go_on_without_the_log_when_its_folder_cannot_be_made() {
    let parent = tempfile::tempdir().unwrap();
    let folder = parent.path().join("logs");
    fs::write(&folder, "a file where the folder goes").unwrap();
    let app = mock_builder()
        .build(strander_lib::context())
        .expect("the app builds");
    let masker = Masker::new(None, Secrets::default());

    install(app.handle(), folder.clone(), LogLevel::Info, masker);

    assert!(folder.is_file());
    assert_eq!(files(parent.path()), [folder]);
}
