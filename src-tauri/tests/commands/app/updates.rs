use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

use serde_json::{Value, json};
use strander_core::records::DATABASE_VERSION;
use strander_lib::updates::{Progress, Release, UpdateError, Work};
use tauri::test::MockRuntime;
use tauri::{App, WebviewWindow};

use crate::support::{app, app_before, call, open};

/// An app for which GitHub has a version that `install` installs.
fn app_with(
    folder: &std::path::Path,
    database: i64,
    install: impl Fn(Progress) -> Work<()> + Send + Sync + 'static,
) -> App<MockRuntime> {
    app_before(
        folder,
        Release::new("0.7.0".into(), "* pins".into(), database, install),
    )
}

fn check(window: &WebviewWindow<MockRuntime>) -> Result<Value, Value> {
    call(window, "check_update", json!({ "args": {} }))
}

fn install(window: &WebviewWindow<MockRuntime>, version: &str) -> Result<Value, Value> {
    call(
        window,
        "install_update",
        json!({ "args": { "version": version } }),
    )
}

fn code(reply: Result<Value, Value>) -> Value {
    reply.unwrap_err()["code"].clone()
}

#[test]
fn should_say_when_this_version_is_the_newest() {
    let folder = tempfile::tempdir().unwrap();
    let app = app(folder.path());
    let window = open(&app);

    assert_eq!(
        check(&window).unwrap(),
        json!({"current": "0.6.0", "found": null, "stage": {"is": "waiting"}})
    );
}

#[test]
fn should_say_what_is_new_and_whether_it_starts_empty() {
    for (database, starts_empty) in [(DATABASE_VERSION, false), (DATABASE_VERSION + 1, true)] {
        let folder = tempfile::tempdir().unwrap();
        let app = app_with(folder.path(), database, |_| Box::pin(async { Ok(()) }));
        let window = open(&app);

        assert_eq!(
            check(&window).unwrap()["found"],
            json!({"version": "0.7.0", "notes": "* pins", "startsEmpty": starts_empty})
        );
    }
}

#[test]
fn should_say_what_an_earlier_look_found_without_another_one() {
    let folder = tempfile::tempdir().unwrap();
    let app = app_with(folder.path(), DATABASE_VERSION, |_| {
        Box::pin(async { Ok(()) })
    });
    let window = open(&app);
    let read = || call(&window, "read_update", json!({ "args": {} })).unwrap();
    assert_eq!(read()["found"], Value::Null);

    let found = check(&window).unwrap();

    assert_eq!(read(), found);
}

#[test]
fn should_install_only_the_version_that_the_person_read_about() {
    let folder = tempfile::tempdir().unwrap();
    let installs = Arc::new(AtomicUsize::new(0));
    let counted = Arc::clone(&installs);
    let app = app_with(folder.path(), DATABASE_VERSION, move |_| {
        counted.fetch_add(1, Ordering::Relaxed);
        Box::pin(async { Ok(()) })
    });
    let window = open(&app);
    assert_eq!(code(install(&window, "0.7.0")), "update.changed");
    check(&window).unwrap();
    assert_eq!(code(install(&window, "0.8.0")), "update.changed");
    assert_eq!(
        code(call(&window, "restart_app", json!({ "args": {} }))),
        "update.nothing"
    );

    let done = install(&window, "0.7.0").unwrap();

    assert_eq!(done["stage"], json!({"is": "installed"}));
    assert_eq!(check(&window).unwrap(), done);
    assert_eq!(code(install(&window, "0.7.0")), "update.under-way");
    assert_eq!(installs.load(Ordering::Relaxed), 1);
}

#[test]
fn should_tell_every_window_how_far_it_is_and_begin_it_once() {
    let folder = tempfile::tempdir().unwrap();
    let (end, ended) = tokio::sync::oneshot::channel::<()>();
    let ended = Mutex::new(Some(ended));
    let app = app_with(folder.path(), DATABASE_VERSION, move |progress| {
        progress(40);
        let ended = ended.lock().unwrap().take().unwrap();
        Box::pin(async move { ended.await.map_err(|_| UpdateError::NotInstalled) })
    });
    let window = open(&app);
    check(&window).unwrap();

    let installing = {
        let window = window.clone();
        std::thread::spawn(move || install(&window, "0.7.0"))
    };
    let downloading = json!({"is": "downloading", "percent": 40});
    while check(&window).unwrap()["stage"] != downloading {
        std::thread::yield_now();
    }

    assert_eq!(code(install(&window, "0.7.0")), "update.under-way");
    end.send(()).unwrap();
    let done = installing.join().unwrap().unwrap();
    assert_eq!(done["stage"], json!({"is": "installed"}));
}

#[test]
fn should_offer_it_again_after_a_failure() {
    let folder = tempfile::tempdir().unwrap();
    let app = app_with(folder.path(), DATABASE_VERSION, |_| {
        Box::pin(async { Err(UpdateError::Refused) })
    });
    let window = open(&app);
    check(&window).unwrap();

    assert_eq!(code(install(&window, "0.7.0")), "update.refused");

    assert_eq!(check(&window).unwrap()["stage"], json!({"is": "waiting"}));
}
