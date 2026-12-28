//! What it means on a Mac to close the last window: it goes out of sight, and Strander goes on. The page stays as it is, and so does
//! what runs in the terminals. A click on the icon in the Dock brings the window back, and only Quit ends the app.
//!
//! Elsewhere nothing would bring the window back, so there the app ends with it. A window that is not the last one ends, see `windows.rs`.

use std::collections::HashMap;
use std::sync::{Mutex, PoisonError};

#[cfg(target_os = "macos")]
pub(crate) use macos::{bring_back, close, keep};

/// Whether each window is closed, and how it was before, by its label.
#[derive(Debug, Default)]
struct Closing(Mutex<HashMap<String, State>>);

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
enum State {
    #[default]
    Open,
    /// Closed while it filled the screen, which it has to leave first: the Mac would keep an empty black screen in its place.
    LeavesFullScreen,
    Closed {
        was_full: bool,
    },
}

/// What is to be done with the window.
#[derive(Debug, PartialEq, Eq)]
enum Step {
    Nothing,
    Hide,
    LeaveFullScreen,
}

impl Closing {
    /// The person closes the window.
    fn close(&self, label: &str, is_full: bool) -> Step {
        self.change(label, |state| match state {
            // Pressed twice.
            State::LeavesFullScreen => (state, Step::Nothing),
            _ if is_full => (State::LeavesFullScreen, Step::LeaveFullScreen),
            _ => (State::Closed { was_full: false }, Step::Hide),
        })
    }

    /// The window has left full screen, because it was closed or because the person wanted it so.
    fn left_full_screen(&self, label: &str) -> Step {
        self.change(label, |state| match state {
            State::LeavesFullScreen => (State::Closed { was_full: true }, Step::Hide),
            _ => (state, Step::Nothing),
        })
    }

    /// The person wants the window back. Tells whether it filled the screen when they closed it.
    fn open(&self, label: &str) -> bool {
        self.change(label, |state| {
            let was_full = matches!(
                state,
                State::LeavesFullScreen | State::Closed { was_full: true }
            );
            (State::Open, was_full)
        })
    }

    /// Whether the person closed the window.
    fn is_closed(&self, label: &str) -> bool {
        self.change(label, |state| (state, state != State::Open))
    }

    fn change<T>(&self, label: &str, next: impl FnOnce(State) -> (State, T)) -> T {
        let mut states = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let state = states.entry(label.to_owned()).or_default();
        let (after, answer) = next(*state);
        *state = after;
        answer
    }
}

#[cfg(target_os = "macos")]
mod macos {
    use std::ptr::NonNull;

    use block2::RcBlock;
    use objc2_app_kit::{NSWindow, NSWindowDidExitFullScreenNotification};
    use objc2_foundation::{NSNotification, NSNotificationCenter};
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
            Step::Hide => window.hide(),
            Step::LeaveFullScreen => window.set_fullscreen(false),
        };
        if let Err(error) = done {
            log::error!("The window could not be closed: {error}");
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_hide_a_window_and_bring_it_back_as_often_as_the_person_likes() {
        let closing = Closing::default();

        for _ in 0..2 {
            assert_eq!(closing.close("main", false), Step::Hide);
            assert!(closing.is_closed("main") && !closing.is_closed("window-2"));
            assert!(!closing.open("main"));
            assert!(!closing.is_closed("main"));
        }
    }

    #[test]
    fn should_leave_full_screen_before_it_hides_and_come_back_to_it() {
        let closing = Closing::default();

        assert_eq!(closing.close("main", true), Step::LeaveFullScreen);
        assert_eq!(closing.close("main", false), Step::Nothing, "pressed twice");
        assert_eq!(closing.left_full_screen("main"), Step::Hide);
        assert!(closing.open("main"));

        assert_eq!(closing.close("main", false), Step::Hide);
        assert!(!closing.open("main"), "it was not full this time");
    }

    #[test]
    fn should_stay_when_it_only_leaves_full_screen() {
        assert_eq!(Closing::default().left_full_screen("main"), Step::Nothing);
    }

    #[test]
    fn should_stay_when_it_is_wanted_back_while_it_leaves_full_screen() {
        let closing = Closing::default();
        closing.close("main", true);

        assert!(closing.open("main"));
        assert_eq!(closing.left_full_screen("main"), Step::Nothing);
    }
}
