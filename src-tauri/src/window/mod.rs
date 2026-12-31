//! The app's own windows. Here is the one function that creates one, and the locks it sets.

mod address;
#[cfg(any(target_os = "macos", test))]
pub(crate) mod closing;
mod focus;
#[cfg(target_os = "macos")]
pub(crate) mod menu;
mod open_windows;
pub(crate) mod position;

use std::path::Path;
use std::sync::{Arc, Mutex, Once, PoisonError};
use std::time::Duration;

use strander_agents::Agents;
use strander_core::terminals::Terminals;
#[cfg(not(target_os = "macos"))]
use tauri::Url;
#[cfg(target_os = "macos")]
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::{NewWindowResponse, PageLoadEvent, PermissionResponse};
use tauri::{
    AppHandle, LogicalPosition, Manager, Runtime, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    WindowEvent,
};

use crate::html_pages;
use crate::no_network;

pub use address::Start;
pub(crate) use focus::{bring_to, focused, go_to, go_to_terminal, is_in_front};
pub use open_windows::{Shown, WindowNews, Windows};

use address::{address_again, app_origin, is_same_origin};
use open_windows::{BESIDE, Close};

/// How far a window is from the one that it was opened in, to the right and down.
const STEP: f64 = 28.0;

/// The longest title that the system is given, in letters.
const TITLE: usize = 200;

/// How long the window waits for its page. After that it is shown without one, so that nobody waits for nothing.
const LONGEST_WAIT: Duration = Duration::from_secs(3);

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

/// Creates a window, locked.
///
/// The window may navigate only within the app's own origin, and a frame in it to a sealed page of [`html_pages`] too, every
/// new-window request is denied, and every device permission request the webview passes on, such as camera or microphone, is
/// denied. On macOS it passes on no location request: WebKit denies those itself. No other code creates a window.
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
        .on_navigation(move |url| is_same_origin(url, &origin) || html_pages::is_page(url))
        .on_new_window(|_, _| NewWindowResponse::Deny)
        .on_permission_request(|_, _| PermissionResponse::Deny)
        // A page that is loaded again does not know the terminals of the one before, nor what ran, which nobody could
        // close then.
        .on_page_load(move |window, load| match load.event() {
            PageLoadEvent::Started => {
                window
                    .state::<Arc<Terminals>>()
                    .close_all_of(window.label());
                let _ = html_pages::run::stop(&window);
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
        // elsewhere reaches the page, which refuses it: see `use-refused-drops.ts`.
        .disable_drag_drop_handler()
        // The window-state plugin places the window first, so that it never jumps.
        .visible(false);
    let builder = match at {
        Some(at) => builder.position(at.x, at.y),
        None => builder,
    };

    #[cfg(feature = "e2e")]
    let builder = crate::e2e::keep_in_front(builder);

    // The page draws the title bar's content under the window's controls.
    #[cfg(target_os = "macos")]
    let builder = builder
        .title_bar_style(tauri::TitleBarStyle::Overlay)
        .hidden_title(true)
        // In the middle of the page's bar, which is 40 px high. The buttons stand 2 px above the middle of the place that
        // this gives them. In full screen the page draws its own in the same place, in `window-controls.tsx`.
        .traffic_light_position(tauri::LogicalPosition::new(16.0, 22.0))
        // While the window is closed, the page still takes what the programs in the terminals write. macOS would stop such a
        // page after a while, and a program that nobody reads waits.
        .background_throttling(BackgroundThrottlingPolicy::Disabled);

    // The page of the app needs no network, and what it draws was written by others. Under `tauri dev` it comes from a server.
    #[cfg(not(target_os = "macos"))]
    let builder = if tauri::is_dev() {
        builder
    } else {
        let nowhere = format!("http://{}:{}", no_network::HOST, no_network::PORT);
        builder.proxy_url(Url::parse(&nowhere).expect("the address is a valid URL"))
    };

    app.state::<Windows>().add(label);
    let window = builder
        .build()
        .inspect_err(|_| app.state::<Windows>().remove(label))?;
    follow(&window);
    #[cfg(target_os = "macos")]
    closing::last_window::keep(&window)?;
    #[cfg(target_os = "macos")]
    if !tauri::is_dev() {
        window.with_webview(|webview| {
            // SAFETY: Tauri gives the view of this window, which lives, and calls this on the main thread.
            let view = unsafe { webview.inner().cast::<objc2_web_kit::WKWebView>().as_ref() };
            if let Err(error) = view.map_or(Err("there is no view"), no_network::lead) {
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
                    closing::last_window::close(&own);
                }
                // The app ends with it.
                #[cfg(not(target_os = "macos"))]
                Close::Last => {}
                Close::Asked => api.prevent_close(),
                Close::Now => {}
            }
        }
        // The system says which one it is. What a page tells can change behind another window too.
        WindowEvent::Focused(true) => own.state::<Agents>().note_front(own.label()),
        WindowEvent::Destroyed => {
            // In this order: what its page still says after that is forgotten by `note_open`.
            own.state::<Windows>().remove(own.label());
            own.state::<Agents>().forget_window(own.label());
            own.state::<Arc<Terminals>>().close_all_of(own.label());
            html_pages::run::forget(own.app_handle(), own.label());
        }
        _ => {}
    });
}

fn show<R: Runtime>(window: &WebviewWindow<R>) {
    if let Err(error) = window.show() {
        log::error!("The window could not be shown: {error}");
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn should_declare_no_window_in_the_configuration() {
        let context = crate::context::<tauri::Wry>();

        assert!(
            context.config().app.windows.is_empty(),
            "windows are created in `window/mod.rs`, not declared in Tauri's configuration"
        );
    }
}
