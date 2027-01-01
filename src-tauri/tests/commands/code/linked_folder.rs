use std::fs;
use std::path::Path;
use std::process::Command;

use serde_json::{Value, json};
use tauri::WebviewWindow;
use tauri::test::MockRuntime;

use super::codebase::with_project;
use crate::support::{app_choosing, call, logged, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const PROJECT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const FOLDER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea0";
const OTHER: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ea1";

fn place(id: &str) -> Value {
    json!({"workspaceId": WORKSPACE, "projectId": PROJECT, "id": id})
}

fn run(window: &WebviewWindow<MockRuntime>, command: &str, args: Value) -> Result<Value, Value> {
    call(window, command, json!({ "args": args })).map_err(|error| error["code"].clone())
}

/// A project of which the person chose the folder `chosen`.
fn chooses(data: &Path, chosen: &Path) -> (tauri::App<MockRuntime>, WebviewWindow<MockRuntime>) {
    let app = app_choosing(data, Some(chosen.to_owned()));
    let window = open(&app);
    with_project(&window);
    (app, window)
}

#[test]
fn should_link_an_ordinary_folder_and_use_its_files_but_no_git() {
    let disk = tempfile::tempdir().unwrap();
    let chosen = disk.path().canonicalize().unwrap().join("Research");
    fs::create_dir_all(chosen.join("private_offers")).unwrap();
    fs::write(chosen.join("private_notes.txt"), "a").unwrap();
    let data = tempfile::tempdir().unwrap();
    let (_app, window) = chooses(data.path(), &chosen);

    let linked = run(&window, "link_folder", place(FOLDER)).unwrap();
    assert_eq!(linked["is"], "linked");
    assert_eq!(linked["folder"]["folder"], json!(chosen));
    let project = json!({"workspaceId": WORKSPACE, "projectId": PROJECT});
    let listed = run(&window, "list_linked_folders", project.clone());
    assert_eq!(listed, Ok(json!([linked["folder"]])));
    assert_eq!(run(&window, "list_codebases", project), Ok(json!([])));

    let of = |more: Value| {
        let mut args = more;
        args["codebase"] = place(FOLDER);
        args
    };
    let read = of(json!({"path": "private_notes.txt", "known": null}));
    let read = run(&window, "read_code_file", read);
    assert_eq!(read.unwrap()["text"], "a");
    let git = run(&window, "read_git_state", place(FOLDER));
    assert_eq!(git, Err(json!("codebase.not-found")));

    let to = |path: &str, into: &str| json!({"project": {"workspaceId": WORKSPACE, "projectId": PROJECT}, "from": FOLDER, "path": path, "to": FOLDER, "into": into});
    let copied = run(&window, "copy_linked_entry", to("private_notes.txt", ""));
    assert_eq!(copied, Ok(json!("private_notes copy.txt")));
    let args = to("private_notes.txt", "private_offers");
    let moved = run(&window, "move_linked_entry", args);
    assert_eq!(moved, Ok(json!("private_offers/private_notes.txt")));
    assert!(chosen.join("private_offers/private_notes.txt").is_file());
    let itself = to("private_offers", "private_offers");
    for command in ["move_linked_entry", "copy_linked_entry"] {
        let refused = run(&window, command, itself.clone());
        assert_eq!(refused, Err(json!("code.in-itself")));
        for way in ["../secret", "/etc/passwd", ".git/config"] {
            for args in [to(way, ""), to("private_offers", way)] {
                assert_eq!(run(&window, command, args), Err(json!("arguments.invalid")));
            }
        }
    }

    assert_eq!(
        run(&window, "unlink_folder", place(FOLDER)),
        Ok(Value::Null)
    );
    let args = to("private_offers", "");
    let gone = run(&window, "move_linked_entry", args);
    assert_eq!(gone, Err(json!("linked-folder.not-found")));
    assert!(chosen.join("private_offers").is_dir());
    assert!(
        !logged()
            .iter()
            .any(|line| line.to_string().contains("private_offers"))
    );
}

#[test]
fn should_ask_what_a_folder_with_git_is_linked_as_and_link_it_once() {
    let disk = tempfile::tempdir().unwrap();
    let chosen = disk.path().canonicalize().unwrap().join("shop");
    fs::create_dir_all(chosen.join(".git")).unwrap();
    for (command, list) in [
        ("link_chosen_folder", "list_linked_folders"),
        ("link_chosen_codebase", "list_codebases"),
    ] {
        let data = tempfile::tempdir().unwrap();
        let (_app, window) = chooses(data.path(), &chosen);
        let not_chosen = Err(json!("linked-folder.not-chosen"));
        assert_eq!(run(&window, command, place(FOLDER)), not_chosen);

        let asked = run(&window, "link_folder", place(FOLDER));
        assert_eq!(asked, Ok(json!({"is": "has-git", "name": "shop"})));
        let project = json!({"workspaceId": WORKSPACE, "projectId": PROJECT});
        assert_eq!(run(&window, list, project.clone()), Ok(json!([])));

        assert_eq!(run(&window, command, place(OTHER)), not_chosen);
        let linked = run(&window, command, place(FOLDER)).unwrap();
        assert_eq!(linked["folder"], json!(chosen));
        assert_eq!(run(&window, list, project), Ok(json!([linked])));
        assert_eq!(run(&window, command, place(FOLDER)), not_chosen);
    }
}

#[test]
fn should_link_no_codebase_whose_repository_uses_another_folder() {
    let disk = tempfile::tempdir().unwrap();
    let chosen = disk.path().canonicalize().unwrap().join("shop");
    fs::create_dir(&chosen).unwrap();
    for args in [&["init"][..], &["config", "core.worktree", "/tmp"]] {
        let mut git = Command::new("git");
        let output = git.current_dir(&chosen).args(args).output().unwrap();
        assert!(output.status.success(), "{args:?}");
    }
    let data = tempfile::tempdir().unwrap();
    let (_app, window) = chooses(data.path(), &chosen);
    let refused = Err(json!("git.other-folder"));

    assert_eq!(run(&window, "link_codebase", place(FOLDER)), refused);
    run(&window, "link_folder", place(FOLDER)).unwrap();
    assert_eq!(run(&window, "link_chosen_codebase", place(FOLDER)), refused);

    let project = json!({"workspaceId": WORKSPACE, "projectId": PROJECT});
    assert_eq!(run(&window, "list_codebases", project), Ok(json!([])));
}

#[test]
fn should_show_an_image_and_open_a_file_in_an_app_that_cannot_run_it() {
    let disk = tempfile::tempdir().unwrap();
    let chosen = disk.path().canonicalize().unwrap().join("Research");
    fs::create_dir(&chosen).unwrap();
    let mut image = b"\x89PNG\r\n\x1a\n\0\0\0\x0dIHDR".to_vec();
    image.extend([0, 0, 0, 2, 0, 0, 0, 1]);
    fs::write(chosen.join("basket.png"), &image).unwrap();
    fs::write(chosen.join("Plan.pdf"), "%PDF").unwrap();
    let data = tempfile::tempdir().unwrap();
    let (_app, window) = chooses(data.path(), &chosen);
    run(&window, "link_folder", place(FOLDER)).unwrap();
    let file = |path: &str| json!({"folder": place(FOLDER), "path": path});

    let shown = run(&window, "read_linked_image", file("basket.png"));
    assert_eq!(shown, Ok(json!(image)));
    let refused = run(&window, "read_linked_image", file("Plan.pdf"));
    assert_eq!(refused, Err(json!("code.no-image")));
    let mut facts = run(&window, "look_at_linked_file", file("Plan.pdf")).unwrap();
    assert!(facts["changedAt"].take().is_string());
    assert_eq!(facts, json!({"size": 4, "changedAt": null}));
    let apps = run(&window, "list_apps_of_linked_file", file("Plan.pdf"));
    let preview = json!({"id": "com.apple.Preview", "name": "Preview"});
    assert_eq!(apps, Ok(json!({"app": preview, "apps": [preview]})));

    let open_in = |app: &str| {
        let mut args = file("Plan.pdf");
        args["app"] = json!(app);
        run(&window, "open_linked_file", args)
    };
    assert_eq!(open_in("com.apple.Terminal"), Err(json!("code.no-app")));
    assert_eq!(open_in("com.apple.Preview"), Ok(Value::Null));
    let opened = fs::read_to_string(data.path().join("opened-in-app")).unwrap();
    let place = chosen.join("Plan.pdf");
    assert_eq!(opened, format!("com.apple.Preview {}", place.display()));

    for command in [
        "read_linked_image",
        "look_at_linked_file",
        "list_apps_of_linked_file",
    ] {
        for way in ["../secret.png", "/etc/passwd", ".git/a.png"] {
            assert_eq!(
                run(&window, command, file(way)),
                Err(json!("arguments.invalid"))
            );
        }
    }
}
