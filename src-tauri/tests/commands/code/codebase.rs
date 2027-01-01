use std::fs;

use serde_json::{Value, json};
use tauri::WebviewWindow;
use tauri::test::MockRuntime;

use crate::support::{app, app_choosing, call, logged, open};

const WORKSPACE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e00";
const PROJECT: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8e9f";
const CODEBASE: &str = "0193b5e2-7c4a-7d3e-9f21-4a5b6c7d8ee0";

pub fn with_project(window: &WebviewWindow<MockRuntime>) {
    let workspace = json!({"id": WORKSPACE, "name": "Acme"});
    call(window, "create_workspace", json!({ "args": workspace })).unwrap();
    let details = json!({"name": "Checkout", "description": "", "instructions": ""});
    let project = json!({"workspaceId": WORKSPACE, "id": PROJECT, "details": details, "colour": "blue", "isOpenToAi": true});
    call(window, "create_project", json!({ "args": project })).unwrap();
}

pub fn codebase() -> Value {
    json!({"workspaceId": WORKSPACE, "projectId": PROJECT, "id": CODEBASE})
}

pub fn of_codebase(more: Value) -> Value {
    let mut args = more;
    args["codebase"] = codebase();
    json!({ "args": args })
}

#[test]
fn should_say_which_linked_files_are_there_and_nothing_of_others() {
    let disk = tempfile::tempdir().unwrap();
    let disk = disk.path().canonicalize().unwrap();
    let chosen = disk.join("shop");
    fs::create_dir_all(chosen.join(".git")).unwrap();
    fs::create_dir(chosen.join("src")).unwrap();
    for file in ["src/a b.rs", ".git/config", "../secret"] {
        fs::write(chosen.join(file), "").unwrap();
    }
    std::os::unix::fs::symlink(disk.join("secret"), chosen.join("link")).unwrap();
    let data = tempfile::tempdir().unwrap();
    let app = app_choosing(data.path(), Some(chosen.clone()));
    let window = open(&app);
    with_project(&window);
    call(&window, "link_codebase", json!({ "args": codebase() })).unwrap();
    let paths = [
        "src/a b.rs",
        "src",
        "gone.rs",
        ".git/config",
        "../secret",
        "link",
        "/etc/passwd",
        "",
    ];
    let args = || of_codebase(json!({ "paths": paths }));

    let there = call(&window, "check_code_files", args());
    let only_first: Vec<_> = (0..paths.len()).map(|at| at == 0).collect();
    assert_eq!(there, Ok(json!(only_first)));

    fs::remove_file(chosen.join("src/a b.rs")).unwrap();
    let there = call(&window, "check_code_files", args());
    assert_eq!(there, Ok(json!(vec![false; paths.len()])));
}

#[test]
fn should_open_a_file_of_the_codebase_in_an_app_that_is_offered_and_nothing_else() {
    let disk = tempfile::tempdir().unwrap();
    let disk = disk.path().canonicalize().unwrap();
    let chosen = disk.join("shop");
    fs::create_dir_all(chosen.join("src")).unwrap();
    fs::create_dir(chosen.join(".git")).unwrap();
    for file in ["main.rs", "src/--line", ".git/config"] {
        fs::write(chosen.join(file), "").unwrap();
    }
    fs::write(disk.join("secret"), "").unwrap();
    std::os::unix::fs::symlink(disk.join("secret"), chosen.join("link")).unwrap();
    let data = tempfile::tempdir().unwrap();
    let app = app_choosing(data.path(), Some(chosen.clone()));
    let window = open(&app);
    with_project(&window);
    call(&window, "link_codebase", json!({ "args": codebase() })).unwrap();
    let go = |path: &str, app: &str| {
        let args = of_codebase(json!({"path": path, "line": 7, "app": app}));
        call(&window, "open_code_file", args).map_err(|error| error["code"].clone())
    };
    let opened = || fs::read_to_string(data.path().join("opened-in-app"));

    let offered = call(&window, "list_apps", json!({ "args": {} }));
    assert_eq!(offered, Ok(json!([{"id": "dev.zed.Zed", "name": "Zed"}])));
    for refused in [
        "src",
        "gone.rs",
        "link",
        ".git/config",
        "../secret",
        "/etc/passwd",
    ] {
        assert!(go(refused, "dev.zed.Zed").is_err(), "{refused}");
    }
    for unknown in ["com.apple.Terminal", "com.acme.other", "-a", "/bin/sh"] {
        assert_eq!(go("main.rs", unknown), Err(json!("code.no-app")));
    }
    assert!(opened().is_err(), "nothing was opened");
    for file in ["main.rs", "src/--line"] {
        assert_eq!(go(file, "dev.zed.Zed"), Ok(Value::Null));
        let told = format!("dev.zed.Zed {}/{file}:7", chosen.display());
        assert_eq!(opened().unwrap(), told);
    }
}

#[test]
fn should_link_the_folder_that_the_person_chooses_and_open_and_save_a_file_in_it() {
    let disk = tempfile::tempdir().unwrap();
    let chosen = disk.path().canonicalize().unwrap().join("shop");
    fs::create_dir(&chosen).unwrap();
    fs::write(chosen.join("main.rs"), "fn private_name() {}\n").unwrap();
    let data = tempfile::tempdir().unwrap();
    let app = app_choosing(data.path(), Some(chosen.clone()));
    let window = open(&app);
    with_project(&window);

    let linked = call(&window, "link_codebase", json!({ "args": codebase() })).unwrap();
    assert_eq!(linked["folder"], json!(chosen));
    let project = json!({"workspaceId": WORKSPACE, "projectId": PROJECT});
    let listed = call(
        &window,
        "list_codebases",
        json!({ "args": project.clone() }),
    );
    assert_eq!(listed, Ok(json!([linked])));

    let folders = of_codebase(json!({"folders": [""]}));
    assert_eq!(
        call(&window, "list_code_folders", folders),
        Ok(
            json!([{"path": "", "entries": [{"name": "main.rs", "isFolder": false, "isPackage": false}], "isCut": false}])
        )
    );
    let read = |known: Value| {
        let args = of_codebase(json!({"path": "main.rs", "known": known}));
        call(&window, "read_code_file", args)
    };
    let file = read(Value::Null).unwrap();
    assert_eq!(file["text"], "fn private_name() {}\n");
    assert_eq!(file["canWrite"], true);
    assert_eq!(read(file["stamp"].clone()), Ok(Value::Null));

    let find = |command: &str, sought: &str| {
        call(&window, command, of_codebase(json!({"sought": sought})))
    };
    assert_eq!(
        find("find_code_files", "main"),
        Ok(json!({"files": [{"path": "main.rs", "marks": [[0, 4]]}], "isCut": false}))
    );
    let line = json!({"path": "main.rs", "line": 1, "at": [3, 15], "text": "fn private_name() {}", "marks": [[3, 15]]});
    assert_eq!(
        find("find_code_lines", "private_name"),
        Ok(json!({"lines": [line], "isCut": false}))
    );

    let write = |stamp: &Value| {
        let change = json!({"path": "main.rs", "stamp": stamp, "text": "fn secret_name() {}\n"});
        call(&window, "write_code_file", of_codebase(change))
    };
    let stamp = write(&file["stamp"]).unwrap();
    assert_eq!(read(stamp), Ok(Value::Null));
    assert_eq!(
        write(&file["stamp"]).unwrap_err()["code"],
        "code.changed",
        "it was typed on what is not there any more"
    );

    let create = || {
        let entry = json!({"path": "new_names/fresh_name.rs", "isFolder": false});
        call(&window, "create_code_entry", of_codebase(entry))
    };
    assert_eq!(create(), Ok(Value::Null));
    assert_eq!(
        fs::read(chosen.join("new_names/fresh_name.rs")).unwrap(),
        b""
    );
    assert_eq!(create().unwrap_err()["code"], "code.exists");
    let rename = |name: &str| {
        let names = json!({"path": "new_names", "name": name});
        call(&window, "rename_code_entry", of_codebase(names))
    };
    assert_eq!(rename("main.rs").unwrap_err()["code"], "code.exists");
    assert_eq!(rename("other_names"), Ok(Value::Null));
    assert_eq!(rename("more").unwrap_err()["code"], "code.not-found");
    let delete = |path: &str| {
        let place = json!({ "path": path });
        call(&window, "delete_code_entry", of_codebase(place))
    };
    assert_eq!(delete("other_names"), Ok(Value::Null));
    assert!(!chosen.join("other_names").exists());
    let trashed = chosen.with_file_name("trashed");
    assert!(trashed.join("fresh_name.rs").is_file());
    fs::create_dir(chosen.join("kept")).unwrap();
    assert_eq!(delete("kept").unwrap_err()["code"], "code.no-trash");
    assert_eq!(delete("").unwrap_err()["code"], "code.outside");
    assert!(chosen.join("kept").is_dir());

    call(&window, "unlink_codebase", json!({ "args": codebase() })).unwrap();
    assert_eq!(read(Value::Null).unwrap_err()["code"], "codebase.not-found");
    assert!(chosen.join("main.rs").is_file());
    for word in ["private_name", "secret_name", "fresh_name", "other_names"] {
        assert!(!logged().iter().any(|line| line.to_string().contains(word)));
    }
}

#[test]
fn should_link_nothing_when_no_folder_is_chosen_or_one_that_no_codebase_can_be() {
    let data = tempfile::tempdir().unwrap();
    for (chosen, reply) in [
        (None, Ok(Value::Null)),
        (Some("/".into()), Err(json!("codebase.too-wide"))),
        (
            Some(data.path().to_owned()),
            Err(json!("codebase.too-wide")),
        ),
        (
            Some(data.path().join("nowhere")),
            Err(json!("codebase.no-folder")),
        ),
    ] {
        let data = data.path().join("records");
        let app = app_choosing(&data, chosen);
        let window = open(&app);
        with_project(&window);

        let linked = call(&window, "link_codebase", json!({ "args": codebase() }));

        assert_eq!(linked.map_err(|error| error["code"].clone()), reply);
        fs::remove_dir_all(&data).unwrap();
    }
}

#[test]
fn should_let_the_page_name_no_folder_of_the_mac() {
    let data = tempfile::tempdir().unwrap();
    let app = app(data.path());
    let window = open(&app);
    with_project(&window);
    let mut with_folder = codebase();
    with_folder["folder"] = json!("/etc");

    let linked = call(&window, "link_codebase", json!({ "args": with_folder }));
    assert_eq!(linked.unwrap_err()["code"], "arguments.invalid");
    for path in [
        "/etc/passwd",
        "../secret",
        "src/../../secret",
        ".git/config",
    ] {
        for (command, args) in [
            ("list_code_folders", json!({"folders": [path]})),
            ("read_code_file", json!({"path": path, "known": null})),
            (
                "write_code_file",
                json!({"path": path, "stamp": "", "text": ""}),
            ),
            (
                "create_code_entry",
                json!({"path": path, "isFolder": false}),
            ),
            ("delete_code_entry", json!({"path": path})),
            ("rename_code_entry", json!({"path": path, "name": "a"})),
            ("rename_code_entry", json!({"path": "a", "name": path})),
        ] {
            let refusal = call(&window, command, of_codebase(args)).unwrap_err();
            assert_eq!(refusal["code"], "arguments.invalid", "{command} {path}");
            assert!(!refusal.to_string().contains(path));
        }
    }
}

#[test]
fn should_open_a_terminal_only_in_a_codebase_that_is_linked() {
    let data = tempfile::tempdir().unwrap();
    let app = app(data.path());
    let window = open(&app);
    with_project(&window);
    let start = json!({"in": "codebase", "codebase": codebase()});
    let args = json!({"id": CODEBASE, "columns": 80, "rows": 24, "start": start});

    let opened = call(&window, "open_terminal", json!({ "args": args }));

    assert_eq!(opened.unwrap_err()["code"], "codebase.not-found");
}
