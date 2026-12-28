//! The sealed view in which a page runs, and the one file that it gets.

use std::borrow::Cow;

use strander_core::html_pages::RUNNING_POLICY;
use tauri::http::{Request, Response};
use tauri::{Runtime, WebviewWindow};
use wry::{NewWindowResponse, PermissionResponse, WebView, WebViewBuilder};

use super::lock::Lock;
use super::{Place, RunError};
use crate::html_pages::sealed;

/// The one address that the view knows, in a scheme that is only its own.
const ADDRESS: &str = "page://localhost/";

/// Taken from the page before its own code begins: what reaches others without a load, and what writes to the clipboard.
const TAKEN: &str = "for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'WebTransport']) delete globalThis[name]; delete Document.prototype.execCommand;";

/// Makes the view above the window and has it load the page.
pub(super) fn open<R: Runtime>(
    window: &WebviewWindow<R>,
    file: String,
    place: Place,
    lock: &Lock,
) -> Result<WebView, RunError> {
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
    #[cfg(feature = "e2e")]
    let builder = crate::e2e::write_down_title(builder);

    let view = lock.on(builder).build_as_child(window)?;
    lock.after(&view)?;
    view.load_url(ADDRESS)?;
    Ok(view)
}

/// Whether an address is the page itself, or a place in it.
fn is_own(address: &str) -> bool {
    address.split('#').next() == Some(ADDRESS)
}

fn answer(request: &Request<Vec<u8>>, file: &str) -> Response<Cow<'static, [u8]>> {
    let page = is_own(&request.uri().to_string()).then(|| file.to_owned());
    sealed(page, RUNNING_POLICY).map(Cow::Owned)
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
