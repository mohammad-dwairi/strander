//! The one function that creates the app's windows, and the locks it sets.

use std::path::Path;
use std::sync::{Arc, Mutex, Once, PoisonError};
use std::time::Duration;

use crate::windows::{BESIDE, Close, MAIN, Shown, Windows};
use crate::{pages, running};
use strander_core::terminals::Terminals;
use strander_core::values::Id;
#[cfg(target_os = "macos")]
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::{NewWindowResponse, PageLoadEvent, PermissionResponse};
use tauri::{
    AppHandle, LogicalPosition, Manager, Runtime, Url, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};

/// How far a window is from the one that it was opened in, to the right and down.
const STEP: f64 = 28.0;

/// The longest title that the system is given, in letters.
const TITLE: usize = 200;

/// The address the bundled page is served from in a built app.
const BUNDLED_ORIGIN: &str = "tauri://localhost";

/// How long the window waits for its page. After that it is shown without one, so that nobody waits for nothing.
const LONGEST_WAIT: Duration = Duration::from_secs(3);

/// Where a window begins that is opened beside another one.
pub struct Start<'a> {
    pub workspace: Id,
    pub project: Option<Id>,
    /// The id that the page gives to what it opens.
    pub tab: Option<&'a str>,
    pub codebase: Option<Id>,
}

impl Start<'_> {
    /// The page with all of that in its address, which it reads there also when it is loaded again.
    fn address(&self, label: &str) -> WebviewUrl {
        let mut address = Url::parse(BUNDLED_ORIGIN).expect("the bundled origin is a valid URL");
        let mut said = address.query_pairs_mut();
        said.append_pair("window", label);
        said.append_pair("workspace", &self.workspace.to_string());
        for (name, id) in [("project", self.project), ("codebase", self.codebase)] {
            if let Some(id) = id {
                said.append_pair(name, &id.to_string());
            }
        }
        if let Some(tab) = self.tab {
            said.append_pair("tab", tab);
        }
        drop(said);
        WebviewUrl::App(format!("index.html?{}", address.query().unwrap_or_default()).into())
    }
}

/// The page of a window that a launch opens again. Among several each comes back with what was on its screen, and one alone
/// begins with Home.
fn address_again(label: &str, is_alone: bool) -> WebviewUrl {
    if is_alone && label == MAIN {
        return WebviewUrl::default();
    }
    let again = if is_alone { "" } else { "&again=yes" };
    WebviewUrl::App(format!("index.html?window={label}{again}").into())
}

/// Opens the windows of the launch: those that were open when the app ended last, or the first one.
///
/// # Errors
///
/// Fails when Tauri can create none of them.
pub fn open_all<R: Runtime>(app: &AppHandle<R>, folder: &Path) -> tauri::Result<()> {
    let (windows, labels) = Windows::kept_in(folder);
    app.manage(windows);
    let mut failure = None;
    let mut is_open = false;
    for label in &labels {
        match build(app, label, address_again(label, labels.len() == 1), None) {
            Ok(_) => is_open = true,
            Err(error) => {
                log::error!("A window could not be opened again: {error}");
                failure = Some(error);
            }
        }
    }
    match failure {
        Some(error) if !is_open => Err(error),
        _ => Ok(()),
    }
}

/// Creates another window beside one, which begins where `start` says.
///
/// # Errors
///
/// Fails when Tauri cannot create the window.
pub fn create_beside<R: Runtime>(
    window: &WebviewWindow<R>,
    start: &Start<'_>,
) -> tauri::Result<WebviewWindow<R>> {
    /// Held while a window is made, so that no two get the same label.
    static OPENING: Mutex<()> = Mutex::new(());
    let _opening = OPENING.lock().unwrap_or_else(PoisonError::into_inner);
    let app = window.app_handle();
    let label = (2..)
        .map(|number| format!("{BESIDE}{number}"))
        .find(|label| app.get_webview_window(label).is_none())
        .expect("there is always another number");
    let scale = window.scale_factor()?;
    let at = window.outer_position()?.to_logical::<f64>(scale);
    let at = LogicalPosition::new(at.x + STEP, at.y + STEP);
    let window = build(app, &label, start.address(&label), Some(at))?;
    app.state::<Windows>().keep();
    Ok(window)
}

/// The window that the person is in, or the only one.
pub(crate) fn focused<R: Runtime>(app: &AppHandle<R>) -> Option<WebviewWindow<R>> {
    let mut windows: Vec<_> = app.webview_windows().into_values().collect();
    let at = (windows.iter())
        .position(|window| window.is_focused().unwrap_or_default())
        .or_else(|| (windows.len() == 1).then_some(0))?;
    Some(windows.swap_remove(at))
}

/// Whether the person is in one of the windows.
pub(crate) fn is_in_front<R: Runtime>(app: &AppHandle<R>) -> bool {
    (app.webview_windows().values()).any(|window| window.is_focused().unwrap_or_default())
}

/// Brings a window to the front, also when all of them are closed or in the Dock, and has its page show something: the one that
/// the person is in, or else one that is in sight.
pub(crate) fn bring_to<R: Runtime>(app: &AppHandle<R>, shown: Shown) {
    #[cfg(target_os = "macos")]
    crate::closing::bring_back(app);
    let is_seen = |window: &WebviewWindow<R>| {
        window.is_visible().unwrap_or_default() && !window.is_minimized().unwrap_or_default()
    };
    let windows = app.webview_windows();
    let window = focused(app)
        .or_else(|| windows.values().find(|window| is_seen(window)).cloned())
        .or_else(|| windows.into_values().next());
    let Some(window) = window else { return };
    app.state::<Windows>().show(window.label(), shown);
    if let Err(error) = window.unminimize().and_then(|()| window.set_focus()) {
        log::error!("The window could not be brought to the front: {error}");
    }
}

/// Creates a window, locked.
///
/// The window may navigate only within the app's own origin, and a frame in it to a sealed page of [`pages`] too, every new-window request is denied, and every device
/// permission request the webview passes on, such as camera or microphone, is denied. On macOS it passes on no location
/// request: WebKit denies those itself. No other code creates a window.
///
/// It is hidden until its page is there, because the webview is white or dark as the Mac is before that, and only the page
/// knows the theme that the person chose.
///
/// # Errors
///
/// Fails when Tauri cannot create the window, for example when it is already open.
#[expect(
    clippy::disallowed_methods,
    reason = "this is the one function that may create a window"
)]
fn build<R: Runtime>(
    app: &AppHandle<R>,
    label: &str,
    address: WebviewUrl,
    at: Option<LogicalPosition<f64>>,
) -> tauri::Result<WebviewWindow<R>> {
    let origin = app_origin(tauri::is_dev(), app.config().build.dev_url.as_ref());
    // A page that is loaded again finds the window as the person left it.
    let first = Arc::new(Once::new());
    let shown = Arc::clone(&first);
    let builder = WebviewWindowBuilder::new(app, label, address)
        .title("Strander")
        .on_navigation(move |url| is_same_origin(url, &origin) || pages::is_page(url))
        .on_new_window(|_, _| NewWindowResponse::Deny)
        .on_permission_request(|_, _| PermissionResponse::Deny)
        // A page that is loaded again does not know the terminals of the one before, nor what ran, which nobody could
        // close then.
        .on_page_load(move |window, load| match load.event() {
            PageLoadEvent::Started => {
                window
                    .state::<Arc<Terminals>>()
                    .close_all_of(window.label());
                let _ = running::stop(&window);
            }
            PageLoadEvent::Finished => shown.call_once(|| show(&window)),
        })
        // The system tells the windows apart by it, such as in the menu "Window".
        .on_document_title_changed(|window, title| {
            let title: String = title.chars().take(TITLE).collect();
            let _ = window.set_title(&title);
        })
        .inner_size(1440.0, 900.0)
        .min_inner_size(960.0, 600.0)
        // Tauri's own handler takes every drag before the page, also one that starts in it. Without it a drag from
        // elsewhere reaches the page, which refuses it: see `useRefusedDrops.ts`.
        .disable_drag_drop_handler()
        // The window-state plugin places the window first, so that it never jumps.
        .visible(false);
    let builder = match at {
        Some(at) => builder.position(at.x, at.y),
        None => builder,
    };

    // A Mac stops drawing a window that others cover, and what the tests wait for would never come.
    #[cfg(feature = "e2e")]
    let builder = builder
        .always_on_top(true)
        // Another app in full screen has a screen of its own, where it does not help.
        .initialization_script(include_str!("unseen.js"));

    // The page draws the title bar's content under the window's controls.
    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        // In the middle of the page's bar, which is 40 px high. The buttons stand 2 px above the middle of the place that
        // this gives them. In full screen the page draws its own in the same place, in `WindowControls.tsx`.
        .traffic_light_position(tauri::LogicalPosition::new(16.0, 22.0))
        // While the window is closed, the page still takes what the programs in the terminals write. macOS would stop such a
        // page after a while, and a program that nobody reads waits.
        .background_throttling(BackgroundThrottlingPolicy::Disabled);

    // The page of the app needs no network, and what it draws was written by others. Under `tauri dev` it comes from a server.
    #[cfg(not(target_os = "macos"))]
    let builder = if tauri::is_dev() {
        builder
    } else {
        builder.proxy_url(Url::parse(crate::nowhere::ADDRESS).expect("the address is a valid URL"))
    };

    app.state::<Windows>().add(label);
    let window = builder
        .build()
        .inspect_err(|_| app.state::<Windows>().remove(label))?;
    follow(&window);
    #[cfg(target_os = "macos")]
    crate::closing::keep(&window)?;
    #[cfg(target_os = "macos")]
    if !tauri::is_dev() {
        window.with_webview(|webview| {
            // SAFETY: Tauri gives the view of this window, which lives, and calls this on the main thread.
            let view = unsafe { webview.inner().cast::<objc2_web_kit::WKWebView>().as_ref() };
            if let Err(error) = view.map_or(Err("there is no view"), crate::nowhere::lead) {
                log::warn!(
                    "The window could not be kept from the network below its policy: {error}"
                );
            }
        })?;
    }
    let late = window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(LONGEST_WAIT);
        first.call_once(|| show(&late));
    });
    Ok(window)
}

/// Does what closing a window means, and ends with it what only its page knew.
fn follow<R: Runtime>(window: &WebviewWindow<R>) {
    let own = window.clone();
    window.on_window_event(move |event| match event {
        WindowEvent::CloseRequested { api, .. } => {
            match own.state::<Windows>().close(own.label()) {
                #[cfg(target_os = "macos")]
                Close::Last => {
                    api.prevent_close();
                    crate::closing::close(&own);
                }
                // The app ends with it.
                #[cfg(not(target_os = "macos"))]
                Close::Last => {}
                Close::Asked => api.prevent_close(),
                Close::Now => {}
            }
        }
        WindowEvent::Destroyed => {
            own.state::<Windows>().remove(own.label());
            own.state::<Arc<Terminals>>().close_all_of(own.label());
            running::forget(own.app_handle(), own.label());
        }
        _ => {}
    });
}

fn show<R: Runtime>(window: &WebviewWindow<R>) {
    if let Err(error) = window.show() {
        log::error!("The window could not be shown: {error}");
    }
}

/// The origin the page is served from: the development server under `tauri dev`, the bundled page otherwise.
fn app_origin(is_dev: bool, dev_url: Option<&Url>) -> Url {
    match dev_url {
        Some(url) if is_dev => url.clone(),
        _ => Url::parse(BUNDLED_ORIGIN).expect("the bundled origin is a valid URL"),
    }
}

/// Compares scheme, host and port. `Url::origin` cannot be used: the `tauri` scheme has an opaque origin, which is
/// equal to no other.
fn is_same_origin(url: &Url, origin: &Url) -> bool {
    url.scheme() == origin.scheme()
        && url.host_str() == origin.host_str()
        && url.port_or_known_default() == origin.port_or_known_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn url(text: &str) -> Url {
        Url::parse(text).unwrap()
    }

    #[test]
    fn should_allow_a_page_of_the_bundled_origin() {
        let origin = app_origin(false, None);

        assert!(is_same_origin(&url("tauri://localhost/"), &origin));
        assert!(is_same_origin(
            &url("tauri://localhost/settings?tab=account#top"),
            &origin
        ));
    }

    #[test]
    fn should_refuse_every_other_origin_in_a_built_app() {
        let origin = app_origin(false, Some(&url("http://localhost:1420")));

        for other in [
            "https://example.com/",
            "http://localhost:1420/",
            "tauri://localhost.example.com/",
            "tauri://localhost:1/",
            "tauri://example.com/",
            "asset://localhost/file",
            "about:blank",
            "data:text/html,<p>hello</p>",
            "file:///etc/hosts",
        ] {
            assert!(!is_same_origin(&url(other), &origin), "{other}");
        }
    }

    #[test]
    fn should_allow_only_the_development_server_under_tauri_dev() {
        let origin = app_origin(true, Some(&url("http://localhost:1420")));

        assert!(is_same_origin(&url("http://localhost:1420/main"), &origin));
        for other in [
            "tauri://localhost/",
            "http://localhost:1421/",
            "http://localhost/",
            "https://localhost:1420/",
            "http://127.0.0.1:1420/",
            "http://localhost:1420@example.com/",
            "https://example.com/",
        ] {
            assert!(!is_same_origin(&url(other), &origin), "{other}");
        }
    }

    #[test]
    fn should_say_where_a_window_begins_in_the_address_of_the_page() {
        let [workspace, project, codebase] = [Id::new(), Id::new(), Id::new()];
        let address = |start: Start<'_>| match start.address("window-2") {
            WebviewUrl::App(address) => {
                url(BUNDLED_ORIGIN).join(address.to_str().unwrap()).unwrap()
            }
            _ => panic!("it is a page of the app"),
        };

        let whole = address(Start {
            workspace,
            project: Some(project),
            tab: Some("code:a/b?c&project=#d é"),
            codebase: Some(codebase),
        });
        let short = address(Start {
            workspace,
            project: None,
            tab: None,
            codebase: None,
        });

        assert!(is_same_origin(&whole, &url(BUNDLED_ORIGIN)));
        assert_eq!((whole.path(), whole.fragment()), ("/index.html", None));
        let said: Vec<_> = whole.query_pairs().into_owned().collect();
        let expected = [
            ("window", "window-2".to_owned()),
            ("workspace", workspace.to_string()),
            ("project", project.to_string()),
            ("codebase", codebase.to_string()),
            ("tab", "code:a/b?c&project=#d é".to_owned()),
        ];
        assert_eq!(said, expected.map(|(name, value)| (name.to_owned(), value)));
        assert_eq!(
            short.query(),
            Some(&*format!("window=window-2&workspace={workspace}"))
        );
    }

    #[test]
    fn should_say_in_the_address_whether_a_window_comes_back_as_it_was() {
        let address = |label, is_alone| address_again(label, is_alone).to_string();

        assert_eq!(address("main", true), "index.html");
        assert_eq!(address("window-2", true), "index.html?window=window-2");
        let main = address("main", false);
        assert_eq!(main, "index.html?window=main&again=yes");
    }

    #[test]
    fn should_declare_no_window_in_the_configuration() {
        let context = crate::context::<tauri::Wry>();

        assert!(
            context.config().app.windows.is_empty(),
            "windows are created by `window.rs`, not declared in Tauri's configuration"
        );
    }
}
