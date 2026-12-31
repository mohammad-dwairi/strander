//! Runs the code of a page of HTML, when the person says so, in a view of its own above the window.
//!
//! An AI app wrote that code, so the view is no part of the app: Tauri does not know it, so it has no command, and it gets one
//! file and nothing after that. It cannot hold the window, because WebKit gives it a process of its own. What seals it:
//!
//! - [`RUNNING_POLICY`](strander_core::html_pages::RUNNING_POLICY), which comes with the file.
//! - A lock below that, which refuses every load whatever the policy says: [`lock`]. Without it nothing is run.
//! - The view stays at its one address, opens nothing, saves nothing and is granted no device.
//! - It keeps nothing. All of it is gone once it stops.

mod lock;
mod view;

use std::cell::RefCell;
use std::collections::{BTreeMap, HashMap};
use std::sync::{Mutex, PoisonError};

use tauri::{AppHandle, Runtime, WebviewWindow};
use wry::dpi::{LogicalPosition, LogicalSize};
use wry::{Rect, WebView};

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

/// Why a page does not run.
#[derive(Debug, thiserror::Error)]
pub enum RunError {
    #[error("the page was not started")]
    NotStarted,
    /// One of the parts of the lock could not be made.
    #[cfg_attr(
        not(target_os = "macos"),
        expect(dead_code, reason = "only the lock of macOS can fail")
    )]
    #[error("the page could not be locked: {0}")]
    NoLock(String),
    #[error(transparent)]
    View(#[from] wry::Error),
    #[error(transparent)]
    Window(#[from] tauri::Error),
}

thread_local! {
    /// The view of each window by its label, on the main thread alone. One page runs at a time in each.
    static VIEWS: RefCell<HashMap<String, WebView>> = RefCell::default();
}

/// How often something was asked for in each window: that a page runs, or that none does any more.
static ASKED: Mutex<BTreeMap<String, u64>> = Mutex::new(BTreeMap::new());

/// One time that something was asked for. It is taken before anything else is done for it, so that a page which was stopped while
/// it was read or while its lock was made never starts.
#[derive(Debug)]
pub struct Turn {
    label: String,
    count: u64,
}

impl Turn {
    pub fn next(label: &str) -> Self {
        let mut asked = ASKED.lock().unwrap_or_else(PoisonError::into_inner);
        let count = asked.entry(label.to_owned()).or_default();
        *count += 1;
        Self {
            label: label.to_owned(),
            count: *count,
        }
    }

    /// Whether nothing was asked for in the window since.
    fn is_last(&self) -> bool {
        let asked = ASKED.lock().unwrap_or_else(PoisonError::into_inner);
        asked.get(&self.label) == Some(&self.count)
    }
}

/// Runs a page in the place of the one before in that window, unless something else was asked for since its turn.
///
/// # Errors
///
/// Fails when the system has no such view, or not the lock.
pub async fn start<R: Runtime>(
    window: &WebviewWindow<R>,
    turn: Turn,
    file: String,
    place: Place,
) -> Result<(), RunError> {
    let (answer, mut answered) = tauri::async_runtime::channel(1);
    let on = window.clone();
    window.run_on_main_thread(move || {
        if turn.is_last() {
            end(&turn.label);
        }
        lock::ready(move |lock| {
            let started = lock.and_then(|lock| {
                if !turn.is_last() {
                    return Ok(());
                }
                let view = view::open(&on, file, place, &lock)?;
                VIEWS.with_borrow_mut(|views| views.insert(turn.label, view));
                Ok(())
            });
            let _ = answer.try_send(started);
        });
    })?;
    answered
        .recv()
        .await
        .unwrap_or_else(|| Err(RunError::NotStarted))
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
    let turn = Turn::next(window.label());
    window.run_on_main_thread(move || end(&turn.label))
}

/// The same for a window that is gone.
pub(crate) fn forget<R: Runtime>(app: &AppHandle<R>, label: &str) {
    let turn = Turn::next(label);
    let _ = app.run_on_main_thread(move || end(&turn.label));
}

/// Ends the process of the view with it: code that never rests hears of no end, and would go on by itself.
fn end(label: &str) {
    if let Some(view) = VIEWS.with_borrow_mut(|views| views.remove(label)) {
        lock::end(&view);
    }
}

#[cfg(test)]
mod tests {
    use super::Turn;

    #[test]
    fn should_not_be_the_turn_of_a_page_that_was_stopped_in_its_window_since() {
        let page = Turn::next("main");
        let elsewhere = Turn::next("window-2");
        assert!(page.is_last());

        let stop = Turn::next("main");

        assert!(!page.is_last());
        assert!(stop.is_last());
        assert!(elsewhere.is_last());
    }
}
