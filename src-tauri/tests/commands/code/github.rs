#![cfg(unix)]
use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::Path;
use std::process::Command;

use serde_json::{Value, json};

use crate::code::codebase::{codebase, of_codebase, with_project};
use crate::support::{app_choosing, call, logged, open};

const LIST: &str = r#"{"data": {"viewer": {"login": "mo"}, "waiting": {"nodes": []}, "own": {"nodes": []},
  "repository": {"pullRequests": {"pageInfo": {"hasNextPage": false}, "nodes": [{"number": 7,
    "title": "hidden_title", "author": {"login": "hidden_author"}, "updatedAt": "2026-12-01T08:00:00Z",
    "state": "OPEN", "isDraft": false, "isCrossRepository": false, "headRefName": "faster", "baseRefName": "main",
    "mergeable": "MERGEABLE", "reviewDecision": null, "statusCheckRollup": null}]}}}}"#;

fn set_remote(folder: &Path, address: &str) {
    let mut git = Command::new("git");
    let args = ["config", "remote.origin.url", address];
    assert!(
        git.current_dir(folder)
            .args(args)
            .status()
            .unwrap()
            .success()
    );
}

/// Puts a `gh` where the app looks for it, which always says `answer`, and on its errors `error`.
fn answer(data: &Path, answer: &str, error: &str) {
    let script = format!(
        "#!/bin/sh\necho asked >> '{}/asked'\ncat > /dev/null\ncat <<'END'\n{answer}\nEND\nprintf '%s' '{error}' >&2\n[ -z '{error}' ]\n",
        data.display()
    );
    let gh = data.join("gh");
    fs::write(&gh, script).unwrap();
    fs::set_permissions(&gh, fs::Permissions::from_mode(0o755)).unwrap();
}

#[test]
fn should_ask_github_only_about_the_repository_that_the_person_turned_this_on_for() {
    let disk = tempfile::tempdir().unwrap();
    let folder = disk.path().canonicalize().unwrap();
    let data = tempfile::tempdir().unwrap();
    let app = app_choosing(data.path(), Some(folder.clone()));
    let window = open(&app);
    with_project(&window);
    call(&window, "link_codebase", json!({ "args": codebase() })).unwrap();
    let find = || call(&window, "find_pull_requests", json!({ "args": codebase() })).unwrap();
    let list = || call(&window, "list_pull_requests", json!({ "args": codebase() }));
    let allow = |repository: Value| {
        let args = of_codebase(json!({ "repository": repository }));
        call(&window, "allow_pull_requests", args)
    };
    let page = |number: Value| {
        call(
            &window,
            "open_on_github",
            of_codebase(json!({ "number": number })),
        )
    };
    answer(data.path(), LIST, "");
    assert_eq!(find(), Value::Null, "it has no Git");
    let init = Command::new("git")
        .current_dir(&folder)
        .arg("init")
        .output();
    assert!(init.unwrap().status.success());
    set_remote(
        &folder,
        "https://someone:hidden_key@github.com/acme/shop.git",
    );

    assert_eq!(
        find(),
        json!({"remote": "origin", "host": "github.com", "repository": "acme/shop"})
    );
    for refused in [list(), page(json!(7)), allow(json!("acme/other"))] {
        assert_eq!(refused.unwrap_err()["code"], "github.not-allowed");
    }
    assert!(!data.path().join("asked").exists(), "nothing is on yet");

    assert_eq!(
        allow(json!("acme/shop")).unwrap()["pullRequestsOf"],
        "acme/shop"
    );
    assert_eq!(list().unwrap()["others"][0]["title"], "hidden_title");
    for (number, address) in [
        (json!(7), "https://github.com/acme/shop/pull/7"),
        (Value::Null, "https://github.com/acme/shop/pulls"),
    ] {
        page(number).unwrap();
        let opened = fs::read_to_string(data.path().join("opened")).unwrap();
        assert_eq!(opened, address);
    }

    answer(data.path(), "null", "gh: hidden_words");
    let refusal = list().unwrap_err();
    assert_eq!(refusal["code"], "github.refused");
    assert_eq!(refusal["details"]["said"], "gh: hidden_words");
    answer(data.path(), LIST, "");
    // The person turned it on for another repository than this one.
    set_remote(&folder, "git@github.com:else/where.git");
    assert_eq!(list().unwrap_err()["code"], "github.not-allowed");
    set_remote(&folder, "git@github.com:acme/shop.git");
    list().unwrap();
    allow(Value::Null).unwrap();
    assert_eq!(list().unwrap_err()["code"], "github.not-allowed");
    for word in ["hidden_", "acme"] {
        assert!(!logged().iter().any(|line| line.to_string().contains(word)));
    }
}
