use std::fs;
use std::path::Path;
use std::process::Command;

use serde_json::{Value, json};
use tauri::test::MockRuntime;
use tauri::{App, WebviewWindow};

use crate::code::codebase::{codebase, of_codebase, with_project};
use crate::support::{app_choosing, call, logged, open};

/// An app with one project, to which `folder` is linked.
fn app_with(data: &Path, folder: &Path) -> (App<MockRuntime>, WebviewWindow<MockRuntime>) {
    let app = app_choosing(data, Some(folder.to_owned()));
    let window = open(&app);
    with_project(&window);
    call(&window, "link_codebase", json!({ "args": codebase() })).unwrap();
    (app, window)
}

fn git(folder: &Path, args: &[&str]) {
    let mut git = Command::new("git");
    let output = git.current_dir(folder).args(args).output().unwrap();
    assert!(output.status.success(), "{args:?}");
}

/// The settings that a test must not take from the person who runs it.
fn set_up(folder: &Path) {
    for (name, value) in [
        ("user.name", "Someone"),
        ("user.email", "someone@example.com"),
        ("commit.gpgsign", "false"),
        ("core.hooksPath", ".git/hooks"),
    ] {
        git(folder, &["config", name, value]);
    }
}

#[test]
fn should_commit_what_was_changed_and_start_a_branch() {
    let disk = tempfile::tempdir().unwrap();
    let folder = disk.path().canonicalize().unwrap();
    let data = tempfile::tempdir().unwrap();
    let (_app, window) = app_with(data.path(), &folder);
    let state = || call(&window, "read_git_state", json!({ "args": codebase() })).unwrap();
    assert_eq!(state(), Value::Null, "it has no Git");
    git(&folder, &["init", "--initial-branch=main"]);
    set_up(&folder);
    fs::write(folder.join("private_name.rs"), "fn secret() {}\n").unwrap();
    assert_eq!(
        state()["changes"],
        json!([{"path": "private_name.rs", "kind": "untracked"}])
    );

    let commit = json!({"message": "Say hidden_words", "paths": ["private_name.rs"]});
    call(&window, "commit_files", of_codebase(commit)).unwrap();
    let branch = of_codebase(json!({"name": "faster", "at": null}));
    call(&window, "create_branch", branch).unwrap();

    let after = state();
    assert_eq!(
        (&after["branch"], &after["changes"]),
        (&json!("faster"), &json!([]))
    );
    let args = of_codebase(json!({"path": "private_name.rs"}));
    let committed = call(&window, "read_committed_file", args);
    assert_eq!(committed, Ok(json!("fn secret() {}\n")));
    let find = json!({"branch": "faster", "find": "HIDDEN", "author": "some", "skip": 0});
    let commits = call(&window, "list_commits", of_codebase(find)).unwrap();
    let id = &commits["commits"][0]["id"];
    let commit = call(&window, "read_commit", of_codebase(json!({"commit": id}))).unwrap();
    assert_eq!(commit["message"], "Say hidden_words");
    assert_eq!(
        commit["changes"],
        json!([{"path": "private_name.rs", "kind": "added"}])
    );
    let file = of_codebase(json!({"commit": id, "path": "private_name.rs"}));
    assert_eq!(
        call(&window, "read_commit_file", file).unwrap(),
        json!({"before": null, "after": "fn secret() {}\n"})
    );
    let blamed = of_codebase(json!({"commit": id, "path": "private_name.rs"}));
    let blame = call(&window, "read_blame", blamed).unwrap();
    assert_eq!(blame["commits"][0]["subject"], "Say hidden_words");
    assert_eq!(
        blame["parts"],
        json!([{"commit": 0, "from": 1, "count": 1}])
    );
    fs::write(folder.join("private_name.rs"), "changed").unwrap();
    let rollback = of_codebase(json!({"paths": ["private_name.rs"]}));
    call(&window, "rollback_files", rollback).unwrap();
    assert_eq!(state()["changes"], json!([]));
    let to_main = of_codebase(json!({"name": "main"}));
    call(&window, "switch_branch", to_main).unwrap();
    let branches = call(&window, "list_branches", json!({ "args": codebase() }));
    assert_eq!(branches.unwrap().as_array().unwrap().len(), 2);
    for command in ["fetch_commits", "push_commits"] {
        let refusal = call(&window, command, json!({ "args": codebase() })).unwrap_err();
        assert_eq!(refusal["code"], "git.no-remote", "{command}");
    }
    let pull = of_codebase(json!({"kind": "merge"}));
    let refusal = call(&window, "pull_commits", pull).unwrap_err();
    assert_eq!(refusal["code"], "git.no-remote");
    for word in ["private_name", "secret", "hidden_words", "faster"] {
        assert!(!logged().iter().any(|line| line.to_string().contains(word)));
    }
}

#[test]
fn should_read_a_worktree_only_while_the_person_allows_it() {
    let disk = tempfile::tempdir().unwrap();
    let folder = disk.path().canonicalize().unwrap().join("shop");
    let agent = folder.with_file_name("agent");
    fs::create_dir(&folder).unwrap();
    git(&folder, &["init", "--initial-branch=main"]);
    set_up(&folder);
    git(&folder, &["commit", "--allow-empty", "-m", "First"]);
    git(&folder, &["worktree", "add", agent.to_str().unwrap()]);
    fs::write(agent.join("private_name.rs"), "fn secret() {}\n").unwrap();
    let data = tempfile::tempdir().unwrap();
    let (_app, window) = app_with(data.path(), &folder);

    let worktrees = call(&window, "list_worktrees", json!({ "args": codebase() })).unwrap();
    let read = |at: usize| {
        let of = json!({"worktree": worktrees[at]["id"]});
        call(&window, "read_worktree", of_codebase(of))
    };
    let file = || {
        let mut of = of_codebase(json!({"worktree": worktrees[1]["id"]}));
        of = json!({"args": {"worktree": of["args"], "path": "private_name.rs"}});
        call(&window, "read_worktree_file", of)
    };
    let allow = |is_allowed: bool| {
        let access = of_codebase(json!({ "isAllowed": is_allowed }));
        call(&window, "allow_worktrees", access).unwrap()
    };
    assert_eq!(
        read(0).unwrap()["branch"],
        "main",
        "it is the linked folder"
    );
    for refused in [read(1), file()] {
        assert_eq!(refused.unwrap_err()["code"], "git.worktrees-not-allowed");
    }

    assert_eq!(allow(true)["readsWorktrees"], true);
    assert_eq!(
        read(1).unwrap()["changes"],
        json!([{"path": "private_name.rs", "kind": "untracked"}])
    );
    assert_eq!(
        file().unwrap(),
        json!({"before": null, "after": "fn secret() {}\n"})
    );

    allow(false);
    assert_eq!(read(1).unwrap_err()["code"], "git.worktrees-not-allowed");
    for word in ["private_name", "secret"] {
        assert!(!logged().iter().any(|line| line.to_string().contains(word)));
    }
}

#[cfg(unix)]
#[test]
fn should_give_what_a_hook_says_to_the_person_and_not_to_the_log() {
    use std::os::unix::fs::PermissionsExt;

    let disk = tempfile::tempdir().unwrap();
    let folder = disk.path().canonicalize().unwrap();
    git(&folder, &["init"]);
    set_up(&folder);
    let hook = folder.join(".git/hooks/pre-commit");
    fs::create_dir_all(hook.parent().unwrap()).unwrap();
    fs::write(&hook, "#!/bin/sh\necho hidden_reason\nexit 1\n").unwrap();
    fs::set_permissions(&hook, fs::Permissions::from_mode(0o755)).unwrap();
    fs::write(folder.join("main.rs"), "").unwrap();
    let data = tempfile::tempdir().unwrap();
    let (_app, window) = app_with(data.path(), &folder);

    let commit = json!({"message": "Change", "paths": ["main.rs"]});
    let refusal = call(&window, "commit_files", of_codebase(commit)).unwrap_err();

    assert_eq!(refusal["code"], "git.refused");
    assert_eq!(refusal["details"], json!({"said": "hidden_reason"}));
    assert!(
        !logged()
            .iter()
            .any(|line| line.to_string().contains("hidden_reason"))
    );
}

#[test]
fn should_let_the_page_name_no_option_and_no_file_elsewhere() {
    let data = tempfile::tempdir().unwrap();
    let disk = tempfile::tempdir().unwrap();
    let (_app, window) = app_with(data.path(), &disk.path().canonicalize().unwrap());

    for (command, args) in [
        ("create_branch", json!({"name": "--force"})),
        ("create_branch", json!({"name": "a", "at": "HEAD"})),
        ("switch_branch", json!({"name": "-f"})),
        ("read_committed_file", json!({"path": "../secret"})),
        ("read_committed_file", json!({"path": ".git/config"})),
        (
            "list_commits",
            json!({"branch": "--output=a", "find": null, "author": null, "skip": 0}),
        ),
        ("read_worktree", json!({"worktree": "/etc"})),
        ("read_commit", json!({"commit": "HEAD"})),
        ("read_commit", json!({"commit": "--output=a"})),
        (
            "read_blame",
            json!({"commit": "--contents=/etc/passwd", "path": "a"}),
        ),
        ("read_commit_file", json!({"commit": "HEAD", "path": "a"})),
        ("commit_files", json!({"message": "", "paths": ["main.rs"]})),
        (
            "commit_files",
            json!({"message": "a", "paths": ["/etc/passwd"]}),
        ),
        ("pull_commits", json!({"kind": "--force"})),
    ] {
        let refusal = call(&window, command, of_codebase(args)).unwrap_err();
        assert_eq!(refusal["code"], "arguments.invalid", "{command}");
    }
}
