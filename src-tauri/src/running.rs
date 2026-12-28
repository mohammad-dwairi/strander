//! Runs the code of a page of HTML, when the person says so, in a view of its own above the window.
//!
//! An AI app wrote that code, so the view is no part of the app: Tauri does not know it, so it has no command, and it gets one
//! file and nothing after that. It cannot hold the window, because WebKit gives it a process of its own. What seals it:
//!
//! - [`RUNNING_POLICY`], which comes with the file.
//! - A lock below that, which refuses every load whatever the policy says: [`lock`]. Without it nothing is run.
//! - The view stays at its one address, opens nothing, saves nothing and is granted no device.
//! - It keeps nothing. All of it is gone once it stops.

use std::cell::RefCell;
use std::collections::HashMap;
use std::fmt::Display;

use strander_core::pages::{HEADERS, RUNNING_POLICY};
use tauri::http::{Request, Response, StatusCode};
use tauri::{AppHandle, Runtime, WebviewWindow};
use wry::dpi::{LogicalPosition, LogicalSize};
use wry::{NewWindowResponse, PermissionResponse, Rect, WebView, WebViewBuilder};

#[cfg_attr(target_os = "macos", path = "running/rules.rs")]
#[cfg_attr(not(target_os = "macos"), path = "running/nowhere.rs")]
mod lock;

/// The one address that the view knows, in a scheme that is only its own.
const ADDRESS: &str = "page://localhost/";

/// Taken from the page before its own code begins: what reaches others without a load, and what writes to the clipboard.
const TAKEN: &str = "for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) delete globalThis[name]; delete Document.prototype.execCommand;";

/// Where the tests read the title of a page that runs.
#[cfg(feature = "e2e")]
const SAID: &str = "/tmp/strander-e2e-page";

/// Where the view is in the window, in the pixels of the page of the app.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Place {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Place {
    /// In the pixels of the screen, by the scale of the window. The view would take another one on Linux.
    fn on(self, scale: f64) -> Rect {
        let position = LogicalPosition::new(self.x, self.y);
        let size = LogicalSize::new(self.width.max(1.0), self.height.max(1.0));
        Rect {
            position: position.to_physical::<i32>(scale).into(),
            size: size.to_physical::<u32>(scale).into(),
        }
    }
}

thread_local! {
    /// The view of each window by its label, on the main thread alone. One page runs at a time in each.
    static VIEWS: RefCell<HashMap<String, WebView>> = RefCell::default();
    /// Counts what was asked for in each, so that a page which was stopped before its lock was ready never starts.
    static ASKED: RefCell<HashMap<String, u64>> = RefCell::default();
}

fn next(label: &str) -> u64 {
    ASKED.with_borrow_mut(|asked| {
        let count = asked.entry(label.to_owned()).or_default();
        *count += 1;
        *count
    })
}

fn is_last(label: &str, count: u64) -> bool {
    ASKED.with_borrow(|asked| asked.get(label) == Some(&count))
}

/// Runs a page in the place of the one before in that window.
///
/// # Errors
///
/// Fails when the system has no such view, or not the lock.
pub async fn run<R: Runtime>(
    window: &WebviewWindow<R>,
    file: String,
    place: Place,
) -> Result<(), String> {
    let (answer, mut answered) = tauri::async_runtime::channel(1);
    let on = window.clone();
    window
        .run_on_main_thread(move || {
            let label = on.label().to_owned();
            let asked = next(&label);
            end(&label);
            lock::ready(move |lock| {
                let started = lock.and_then(|lock| {
                    if !is_last(&label, asked) {
                        return Ok(());
                    }
                    let view = view(&on, file, place, &lock)?;
                    VIEWS.with_borrow_mut(|views| views.insert(label, view));
                    Ok(())
                });
                let _ = answer.try_send(started);
            });
        })
        .map_err(in_words)?;
    answered
        .recv()
        .await
        .unwrap_or_else(|| Err("the page was not started".to_owned()))
}

/// Puts the view where the page of the app has room for it, or hides it while something of the app is above it.
///
/// # Errors
///
/// Fails when the window is gone.
pub fn place<R: Runtime>(window: &WebviewWindow<R>, place: Option<Place>) -> tauri::Result<()> {
    let scale = window.scale_factor()?;
    let label = window.label().to_owned();
    window.run_on_main_thread(move || {
        VIEWS.with_borrow(|views| {
            let Some(view) = views.get(&label) else {
                return;
            };
            let placed = place.map_or(Ok(()), |place| view.set_bounds(place.on(scale)));
            if let Err(error) = placed.and_then(|()| view.set_visible(place.is_some())) {
                log::warn!("A page that runs could not be placed: {error}");
            }
        });
    })
}

/// Ends the page that runs in the window, if there is one.
///
/// # Errors
///
/// Fails when the window is gone.
pub fn stop<R: Runtime>(window: &WebviewWindow<R>) -> tauri::Result<()> {
    let label = window.label().to_owned();
    window.run_on_main_thread(move || {
        next(&label);
        end(&label);
    })
}

/// The same for a window that is gone.
pub(crate) fn forget<R: Runtime>(app: &AppHandle<R>, label: &str) {
    let label = label.to_owned();
    let _ = app.run_on_main_thread(move || {
        next(&label);
        end(&label);
    });
}

/// Ends the process of the view with it: code that never rests hears of no end, and would go on by itself.
fn end(label: &str) {
    if let Some(view) = VIEWS.with_borrow_mut(|views| views.remove(label)) {
        lock::end(&view);
    }
}

fn view<R: Runtime>(
    window: &WebviewWindow<R>,
    file: String,
    place: Place,
    lock: &lock::Lock,
) -> Result<WebView, String> {
    let scale = window.scale_factor().unwrap_or(1.0);
    let builder = WebViewBuilder::new()
        .with_incognito(true)
        .with_devtools(false)
        .with_clipboard(false)
        .with_autoplay(false)
        .with_accept_first_mouse(true)
        .with_back_forward_navigation_gestures(false)
        .with_bounds(place.on(scale))
        .with_initialization_script_for_main_only(TAKEN, false)
        .with_custom_protocol("page".to_owned(), move |_, request| answer(&request, &file))
        .with_navigation_handler(|address| is_own(&address))
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_download_started_handler(|_, _| false)
        .with_permission_handler(|_| PermissionResponse::Deny);
    // The tests cannot look into the view, so a page of theirs says in its title what it could do.
    #[cfg(feature = "e2e")]
    let builder = builder.with_document_title_changed_handler(|title| {
        let _ = std::fs::write(SAID, title);
    });

    let view = lock.on(builder).build_as_child(window).map_err(in_words)?;
    lock.after(&view)?;
    view.load_url(ADDRESS).map_err(in_words)?;
    Ok(view)
}

/// Whether an address is the page itself, or a place in it.
fn is_own(address: &str) -> bool {
    address.split('#').next() == Some(ADDRESS)
}

fn answer(request: &Request<Vec<u8>>, file: &str) -> Response<std::borrow::Cow<'static, [u8]>> {
    let is_page = is_own(&request.uri().to_string());
    let status = if is_page {
        StatusCode::OK
    } else {
        StatusCode::NOT_FOUND
    };
    let body = if is_page { file } else { "" };
    HEADERS
        .iter()
        .fold(
            Response::builder()
                .status(status)
                .header("Content-Security-Policy", RUNNING_POLICY)
                .header("Cache-Control", "no-store"),
            |response, (name, value)| response.header(*name, *value),
        )
        .body(body.as_bytes().to_vec().into())
        .expect("the headers are valid")
}

fn in_words(error: impl Display) -> String {
    error.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_give_the_page_at_its_one_address_and_nothing_else() {
        let ask = |address: &str| {
            answer(
                &Request::builder().uri(address).body(Vec::new()).unwrap(),
                "<p>",
            )
        };

        let page = ask(ADDRESS);
        assert_eq!((page.status().as_u16(), &**page.body()), (200, &b"<p>"[..]));
        assert_eq!(page.headers()["content-security-policy"], RUNNING_POLICY);
        for other in [
            "page://localhost/more",
            "page://localhost/?a",
            "page://other/",
        ] {
            let answer = ask(other);
            assert_eq!((answer.status().as_u16(), answer.body().len()), (404, 0));
            assert_eq!(answer.headers()["content-security-policy"], RUNNING_POLICY);
        }
    }

    #[test]
    fn should_let_the_page_go_nowhere_but_to_a_place_in_itself() {
        assert!(is_own("page://localhost/") && is_own("page://localhost/#prices"));
        for other in [
            "https://example.com/",
            "page://localhost/more",
            "page://localhost",
            "tauri://localhost/",
            "about:blank",
            "about:srcdoc",
            "data:text/html,x",
        ] {
            assert!(!is_own(other), "{other}");
        }
    }

    #[test]
    fn should_give_code_no_origin_and_no_address_to_ask() {
        assert!(RUNNING_POLICY.starts_with("default-src 'none'; script-src 'unsafe-inline';"));
        assert!(RUNNING_POLICY.ends_with("; sandbox allow-scripts"));
        for more in [
            "connect-src",
            "frame-src",
            "worker-src",
            "http",
            "same-origin",
            "eval",
        ] {
            assert!(!RUNNING_POLICY.contains(more), "{more}");
        }
    }
}
