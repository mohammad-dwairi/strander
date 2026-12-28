//! The one function that creates the app's window, and the locks it sets.

use std::sync::{Arc, Once};
use std::time::Duration;

use crate::{pages, running};
use strander_core::terminals::Terminals;
#[cfg(target_os = "macos")]
use tauri::utils::config::BackgroundThrottlingPolicy;
use tauri::webview::{NewWindowResponse, PageLoadEvent, PermissionResponse};
use tauri::{AppHandle, Manager, Runtime, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

/// The label of the main window, which its capability names.
pub const MAIN: &str = "main";

/// The address the bundled page is served from in a built app.
const BUNDLED_ORIGIN: &str = "tauri://localhost";

/// How long the window waits for its page. After that it is shown without one, so that nobody waits for nothing.
const LONGEST_WAIT: Duration = Duration::from_secs(3);

/// Creates the main window, locked.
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
pub fn create<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<WebviewWindow<R>> {
    let origin = app_origin(tauri::is_dev(), app.config().build.dev_url.as_ref());
    // A page that is loaded again finds the window as the person left it.
    let first = Arc::new(Once::new());
    let shown = Arc::clone(&first);
    let builder = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::default())
        .title("Strander")
        .on_navigation(move |url| is_same_origin(url, &origin) || pages::is_page(url))
        .on_new_window(|_, _| NewWindowResponse::Deny)
        .on_permission_request(|_, _| PermissionResponse::Deny)
        // A page that is loaded again does not know the terminals of the one before, nor what ran, which nobody could
        // close then.
        .on_page_load(move |window, load| match load.event() {
            PageLoadEvent::Started => {
                window.state::<Arc<Terminals>>().close_all();
                let _ = running::stop(&window);
            }
            PageLoadEvent::Finished => shown.call_once(|| show(&window)),
        })
        .inner_size(1440.0, 900.0)
        .min_inner_size(960.0, 600.0)
        // Tauri's own handler takes every drag before the page, also one that starts in it. Without it a drag from
        // elsewhere reaches the page, which refuses it: see `useRefusedDrops.ts`.
        .disable_drag_drop_handler()
        // The window-state plugin places the window first, so that it never jumps.
        .visible(false);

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

    let window = builder.build()?;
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
    fn should_declare_no_window_in_the_configuration() {
        let context = crate::context::<tauri::Wry>();

        assert!(
            context.config().app.windows.is_empty(),
            "windows are created by `window::create`, not declared in Tauri's configuration"
        );
    }
}
