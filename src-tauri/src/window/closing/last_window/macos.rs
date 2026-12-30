//! Hides the last window of macOS and brings it back.

use std::ptr::NonNull;

use block2::RcBlock;
use objc2_app_kit::{NSWindow, NSWindowDidExitFullScreenNotification};
use objc2_foundation::{NSNotification, NSNotificationCenter};
use strander_agents::Agents;
use tauri::{AppHandle, Manager, Runtime, WebviewWindow};

use super::{Closing, Step};

/// Has the window hidden once it left full screen because the person closed it.
///
/// # Errors
///
/// Fails when the window is gone.
pub(crate) fn keep<R: Runtime>(window: &WebviewWindow<R>) -> tauri::Result<()> {
    window.manage(Closing::default());
    let left = window.clone();
    window.with_webview(move |webview| {
        let block = RcBlock::new(move |_: NonNull<NSNotification>| {
            let left = left.clone();
            // Once everybody else who is told of it has done their part.
            tauri::async_runtime::spawn(async move {
                take(
                    &left,
                    &left.state::<Closing>().left_full_screen(left.label()),
                );
            });
        });
        // SAFETY: Tauri gives its window, which lives as long as the app, and calls this on the main thread, on which the
        // Mac tells of it too. The name is that of a notification of windows.
        unsafe {
            let window = webview.ns_window().cast::<NSWindow>().as_ref();
            NSNotificationCenter::defaultCenter().addObserverForName_object_queue_usingBlock(
                Some(NSWindowDidExitFullScreenNotification),
                window.map(AsRef::as_ref),
                None,
                &block,
            );
        }
    })
}

/// Hides the last window, because the person closes it.
pub(crate) fn close<R: Runtime>(window: &WebviewWindow<R>) {
    let is_full = window.is_fullscreen().unwrap_or_default();
    take(
        window,
        &window.state::<Closing>().close(window.label(), is_full),
    );
}

/// Shows the closed window again as it was, or one that is in the Dock when all of them are.
pub(crate) fn bring_back<R: Runtime>(app: &AppHandle<R>) {
    let windows = app.webview_windows();
    let closing = app.state::<Closing>();
    let is_seen = |window: &&WebviewWindow<R>| {
        window.is_visible().unwrap_or_default() && !window.is_minimized().unwrap_or_default()
    };
    let closed = windows
        .values()
        .find(|window| closing.is_closed(window.label()));
    let window = match closed {
        Some(window) => window,
        // The Mac brings them to the front by itself.
        None if windows.values().any(|window| is_seen(&window)) => return,
        None => match windows.values().next() {
            Some(window) => window,
            None => return,
        },
    };
    let was_full = closing.open(window.label());
    let shown = window
        .unminimize()
        .and_then(|()| window.show())
        .and_then(|()| window.set_focus())
        .and_then(|()| {
            if was_full {
                window.set_fullscreen(true)
            } else {
                Ok(())
            }
        });
    if let Err(error) = shown {
        log::error!("The window could not be brought back: {error}");
    }
}

fn take<R: Runtime>(window: &WebviewWindow<R>, step: &Step) {
    let done = match step {
        Step::Nothing => Ok(()),
        Step::Hide => {
            window.state::<Agents>().note_hidden(window.label());
            window.hide()
        }
        Step::LeaveFullScreen => window.set_fullscreen(false),
    };
    if let Err(error) = done {
        log::error!("The window could not be closed: {error}");
    }
}
