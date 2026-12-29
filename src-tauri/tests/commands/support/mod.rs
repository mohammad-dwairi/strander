//! An app for a test, with whatever stands for its person and their system, and how the page calls it.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, LazyLock, OnceLock};

use serde_json::Value;
use strander_agents::{Agents, Helper};
use strander_core::code::github::GitHub;
use strander_core::foundation::config::LogLevel;
use strander_core::foundation::logging::{Masker, PageLimit, Secrets};
use strander_core::records::Records;
use strander_core::terminals::Terminals;
use strander_core::web_pages::{WebError, WebPage, WebPages};
use strander_lib::notifications::{Drawn, NotificationStanding, Notifications};
use strander_lib::system::dialogs::{Files, FolderChoice};
use strander_lib::system::open::{Apps, Browser, FileOpener, InstalledApp};
use strander_lib::system::trash::Trash;
use strander_lib::window;
use tauri::ipc::{CallbackFn, InvokeBody};
use tauri::test::{INVOKE_KEY, MockRuntime, get_ipc_response, mock_builder};
use tauri::webview::InvokeRequest;
use tauri::{App, Manager, WebviewWindow};

/// The home folder the log writes as `~`.
pub const HOME: &str = "/Users/someone";

/// The secrets the log masks.
pub static SECRETS: LazyLock<Secrets> = LazyLock::new(Secrets::default);

/// The folder of the process's log: the app's log, at `debug`, installed once for all the tests here.
pub fn log_folder() -> &'static Path {
    static FOLDER: OnceLock<tempfile::TempDir> = OnceLock::new();
    FOLDER
        .get_or_init(|| {
            let folder = tempfile::tempdir().unwrap();
            let app = mock_builder()
                .build(strander_lib::context())
                .expect("the app builds");
            let masker = Masker::new(Some(Path::new(HOME)), SECRETS.clone());
            let (_, level, logger) = strander_lib::logging::builder(
                folder.path().to_path_buf(),
                LogLevel::Debug,
                masker,
            )
            .split(app.handle())
            .expect("the log opens");
            tauri_plugin_log::attach_logger(level, logger).expect("no other logger is installed");
            folder
        })
        .path()
}

/// Every line of the process's log so far, read as JSON.
pub fn logged() -> Vec<Value> {
    fs::read_dir(log_folder())
        .unwrap()
        .flat_map(|entry| {
            fs::read_to_string(entry.unwrap().path())
                .unwrap()
                .lines()
                .map(str::to_owned)
                .collect::<Vec<_>>()
        })
        .map(|line| serde_json::from_str(&line).expect("each line is JSON"))
        .collect()
}

/// The app with its files in `folder`, writing to the process's log. Its person chooses nothing in any dialog.
pub fn app(folder: &Path) -> App<MockRuntime> {
    app_choosing(folder, None)
}

/// The app of a person who chooses the folder `chosen` whenever they are asked for one.
pub fn app_choosing(folder: &Path, chosen: Option<PathBuf>) -> App<MockRuntime> {
    app_with(folder, chosen, files_chosen(vec![], None))
}

/// The dialogs for files of a person who always chooses `files`, and `place` for a copy.
pub fn files_chosen(files: Vec<PathBuf>, place: Option<PathBuf>) -> Files {
    Files::new(
        move |_| Box::pin(std::future::ready(files.clone())),
        move |name| Box::pin(std::future::ready(place.as_ref().map(|at| at.join(name)))),
    )
}

/// A browser that writes down in `folder` what it is told to open.
fn browser_in(folder: &Path) -> Browser {
    let opened = folder.join("opened");
    Browser::new(move |address| fs::write(&opened, address).map(|()| true))
}

/// The web, of which only pages about Raft can be reached. What is asked is written down in `folder`.
fn web_in(folder: &Path) -> WebPages {
    let asked = folder.join("asked-site");
    WebPages::new(move |address| {
        fs::write(&asked, address.as_str()).unwrap();
        if !address.as_str().contains("raft") {
            return Err(WebError::Unreachable);
        }
        Ok(WebPage {
            title: Some("Raft".into()),
            summary: None,
            picture: Some(vec![0xff, 0, 7]),
        })
    })
}

/// Two apps, of which one runs what it opens. What they are told to open is written down in `folder`.
fn apps_in(folder: &Path) -> Apps {
    let opened = folder.join("opened-in-app");
    let app = |id: &str, name: &str| InstalledApp {
        id: id.to_owned(),
        name: name.to_owned(),
    };
    Apps::new(
        move || {
            vec![
                app("com.apple.Terminal", "Terminal"),
                app("dev.zed.Zed", "Zed"),
            ]
        },
        move |id, file, line| {
            fs::write(&opened, format!("{id} {}:{line}", file.display())).map(|()| true)
        },
    )
}

/// Stands for the Trash: what is deleted goes beside the codebase, under another name.
fn into_trash(path: &Path) -> std::io::Result<()> {
    if path.ends_with("kept") {
        return Err(std::io::ErrorKind::Unsupported.into());
    }
    let codebase = path.parent().unwrap();
    fs::rename(path, codebase.with_file_name("trashed"))
}

pub fn app_with(folder: &Path, chosen: Option<PathBuf>, files: Files) -> App<MockRuntime> {
    log_folder();
    let records = Records::new(folder);
    let drawn = Drawn::new(NotificationStanding::Undecided);
    let helper = Helper::new(
        "/Applications/Strander.app/Contents/MacOS/strander-mcp".into(),
        None,
        "io.dwairi.strander",
    );
    mock_builder()
        .manage(PageLimit::default())
        .manage(DataFolder(folder.into()))
        .manage(Agents::new(
            records.clone(),
            GitHub::with(folder.join("gh")),
            folder,
            helper,
        ))
        .manage(records)
        .manage(Notifications::new(folder, drawn.clone()))
        .manage(drawn)
        .manage(Arc::new(Terminals::new(folder, false)))
        .manage(FolderChoice::new(
            HOME.into(),
            vec![folder.into()],
            move || Box::pin(std::future::ready(chosen.clone())),
        ))
        .manage(files)
        // An app of their system takes what has the word "opens" in it.
        .manage(FileOpener::new(|file| {
            Ok(fs::read_to_string(file)?.contains("opens"))
        }))
        .manage(GitHub::with(folder.join("gh")))
        .manage(browser_in(folder))
        .manage(web_in(folder))
        .manage(apps_in(folder))
        .manage(Trash::new(into_trash))
        .invoke_handler(strander_lib::commands::handler())
        .build(strander_lib::context())
        .expect("the app builds")
}

struct DataFolder(PathBuf);

pub fn open(app: &App<MockRuntime>) -> WebviewWindow<MockRuntime> {
    window::open_all(app.handle(), &app.state::<DataFolder>().0).expect("the window opens");
    app.get_webview_window("main")
        .expect("it is the first window")
}

/// Calls `command` with `body` as the bundled page in `window` does.
pub fn call(
    window: &WebviewWindow<MockRuntime>,
    command: &str,
    body: Value,
) -> Result<Value, Value> {
    let request = InvokeRequest {
        cmd: command.into(),
        callback: CallbackFn(0),
        error: CallbackFn(1),
        url: "tauri://localhost".parse().unwrap(),
        body: InvokeBody::Json(body),
        headers: Default::default(),
        invoke_key: INVOKE_KEY.into(),
    };
    get_ipc_response(window, request).map(|reply| reply.deserialize().expect("the reply is JSON"))
}

/// Whether Tauri refused the call because no capability of the window grants it.
pub fn is_refused(reply: &Result<Value, Value>) -> bool {
    matches!(reply, Err(Value::String(message)) if message.contains("not allowed"))
}

/// The id of Personal, which is there from the start.
pub fn personal(window: &WebviewWindow<MockRuntime>) -> Value {
    call(window, "list_workspaces", serde_json::json!({ "args": {} })).unwrap()[0]["id"].clone()
}
