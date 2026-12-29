//! What stands for the person and for their Mac in the build that the tests in `e2e/` drive. No test can press a button of a dialog of
//! the system, and none is to reach GitHub, the Trash or another app of whoever runs it. The tests read and write the same places.

use std::io;
use std::path::{Path, PathBuf};

use strander_core::code::github::GitHub;
use strander_core::foundation::values::WebAddress;
use strander_core::web_pages::{WebError, WebPage, WebPages};
use tauri::{AppHandle, Manager, Runtime, WebviewWindowBuilder};
use wry::WebViewBuilder;

use crate::notifications::{Drawn, NotificationStanding, Notifications};
use crate::system::dialogs::{Files, FolderChoice, Wanted};
use crate::system::open::{Apps, Browser, FileOpener, InstalledApp};
use crate::system::trash::Trash;

/// The files that are chosen, and where copies go.
const FILES: &str = "/tmp/strander-e2e-files";
const CODEBASE: &str = "/tmp/strander-e2e-codebase";
const GH: &str = "/tmp/strander-e2e-gh/gh";
/// Where the address is that a browser would have opened.
const BROWSER: &str = "/tmp/strander-e2e-browser";
/// The picture that every page has, and how often a site was asked.
const PICTURE: &str = "/tmp/strander-e2e-web/picture.png";
const ASKED: &str = "/tmp/strander-e2e-web/asked";
const TRASH: &str = "/tmp/strander-e2e-trash";
/// Where the notifications are that would have been drawn.
const NOTIFICATIONS: &str = "/tmp/strander-e2e-notifications.json";
/// Where the title is of a page that runs.
const TITLE: &str = "/tmp/strander-e2e-page";

/// Answers for the person and the system. `own` has the folders of Strander's own files.
pub(crate) fn stand_in<R: Runtime>(
    app: &AppHandle<R>,
    home: PathBuf,
    own: Vec<PathBuf>,
    data_folder: &Path,
) {
    app.manage(FolderChoice::new(home, own, || {
        Box::pin(async { Some(CODEBASE.into()) })
    }));
    app.manage(files());
    app.manage(FileOpener::new(|file| Ok(file.is_file())));
    app.manage(Browser::new(|address| {
        std::fs::write(BROWSER, address).map(|()| true)
    }));
    app.manage(WebPages::new(web_page));
    app.manage(apps());
    app.manage(Trash::new(set_aside));
    let drawn = Drawn::new(NotificationStanding::Undecided).written_to(NOTIFICATIONS);
    app.manage(Notifications::new(data_folder, drawn));
}

/// Answers for every site, which no test is to reach.
fn web_page(address: &WebAddress) -> Result<WebPage, WebError> {
    let asked = std::fs::read_to_string(ASKED).unwrap_or_default();
    let _ = std::fs::write(ASKED, format!("{asked}{address}\n"));
    if address.as_str().ends_with("/private") {
        return Err(WebError::NoPreview);
    }
    Ok(WebPage {
        title: Some("Raft, <b>explained</b>".to_owned()),
        summary: Some("One leader takes every change and copies it to the others.".to_owned()),
        picture: std::fs::read(PICTURE).ok(),
    })
}

/// A program of the tests in the place of the person's `gh`.
pub(crate) fn github() -> GitHub {
    GitHub::with(GH.into())
}

fn files() -> Files {
    let at = |name: &str| Path::new(FILES).join(name);
    Files::new(
        move |wanted| {
            let files = match wanted {
                Wanted::Attachments => vec![at("Offer.pdf"), at("run.command")],
                Wanted::Page => vec![at("Price list.html")],
            };
            Box::pin(async move { files })
        },
        move |name| Box::pin(async move { Some(at("saved").join(name)) }),
    )
}

fn apps() -> Apps {
    let editor = InstalledApp {
        id: "com.example.editor".to_owned(),
        name: "Example Editor".to_owned(),
    };
    Apps::new(
        move || vec![editor.clone()],
        |_, file, _| Ok(file.is_file()),
    )
}

/// Moves what is deleted there.
fn set_aside(path: &Path) -> io::Result<()> {
    let trash = Path::new(TRASH);
    std::fs::create_dir_all(trash)?;
    let name = path.file_name().ok_or(io::ErrorKind::InvalidInput)?;
    std::fs::rename(path, trash.join(name))
}

/// A Mac stops drawing a window that others cover, and what the tests wait for would never come. Another app in full screen has a
/// screen of its own, where it does not help to be in front, so the page gets its frames from a script then.
pub(crate) fn keep_in_front<'a, R: Runtime, M: Manager<R>>(
    builder: WebviewWindowBuilder<'a, R, M>,
) -> WebviewWindowBuilder<'a, R, M> {
    builder
        .always_on_top(true)
        .initialization_script(include_str!("unseen.js"))
}

/// The tests cannot look into the view in which a page runs, so a page of theirs says in its title what it could do.
pub(crate) fn write_down_title(builder: WebViewBuilder<'_>) -> WebViewBuilder<'_> {
    builder.with_document_title_changed_handler(|title| {
        let _ = std::fs::write(TITLE, title);
    })
}
