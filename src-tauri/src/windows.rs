//! The windows that are open beside each other. All of them are alike, and work on the same records.
//!
//! Each one has a page of its own, which asks here for its news: whether another window changed something, and whether the
//! person wants to close it. A window that is not the last one ends when it is closed, so its page saves what is typed and
//! asks the person first when something would be lost. The last one is closed as `closing.rs` says.

use std::collections::BTreeMap;
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

use serde::Serialize;
use tokio::sync::watch;
use tokio::time::timeout;
use ts_rs::TS;

/// How long a page waits for news before it is answered with none.
const LONGEST_WATCH: Duration = Duration::from_secs(30);

/// How long a page has to ask again for its news. One that does not is stuck, or not there yet, and cannot close itself.
const PATIENCE: Duration = Duration::from_secs(2);

/// What a page is told of its own window and the others.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WindowNews {
    /// Changes with everything below.
    version: u32,
    /// Changes when another window changed something in the records.
    changes: u32,
    /// Changes when the person wants to close this window.
    closings: u32,
    /// Whether there is no other window.
    is_alone: bool,
}

impl WindowNews {
    const FIRST: Self = Self {
        version: 1,
        changes: 0,
        closings: 0,
        is_alone: true,
    };
}

/// What happens to a window that the person closes.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum Close {
    /// It is the last one.
    Last,
    /// Its page was told, and ends it.
    Asked,
    /// Its page does not answer, so it ends at once.
    Now,
}

struct Open {
    news: watch::Sender<WindowNews>,
    /// When its page got its news last.
    heard: Option<Instant>,
}

/// Every open window, by its label.
#[derive(Default)]
pub struct Windows(Mutex<BTreeMap<String, Open>>);

impl Windows {
    pub(crate) fn add(&self, label: &str) {
        let mut open = self.lock();
        let window = Open {
            news: watch::Sender::new(WindowNews::FIRST),
            heard: None,
        };
        open.insert(label.to_owned(), window);
        count(&open);
    }

    /// Forgets a window that is gone.
    pub(crate) fn remove(&self, label: &str) {
        let mut open = self.lock();
        if open.remove(label).is_some() {
            count(&open);
        }
    }

    /// Forgets a window that is about to end, unless it is the last one. Two that end at once never both do.
    pub(crate) fn leave(&self, label: &str) -> bool {
        let mut open = self.lock();
        let is_last = open.len() < 2;
        if !is_last {
            open.remove(label);
            count(&open);
        }
        !is_last
    }

    /// The person closes a window.
    pub(crate) fn close(&self, label: &str) -> Close {
        let open = self.lock();
        if open.len() < 2 {
            return Close::Last;
        }
        let Some(window) = open.get(label) else {
            return Close::Now;
        };
        let is_heard = window.news.receiver_count() > 0
            || window.heard.is_some_and(|heard| heard.elapsed() < PATIENCE);
        if !is_heard {
            return Close::Now;
        }
        tell(window, |news| news.closings = news.closings.wrapping_add(1));
        Close::Asked
    }

    /// Tells every other window that one changed something in the records.
    pub(crate) fn changed(&self, by: &str) {
        for (label, window) in &*self.lock() {
            if label != by {
                tell(window, |news| news.changes = news.changes.wrapping_add(1));
            }
        }
    }

    /// Waits until something is not as in the version `since`, and not for ever. A window that is gone has no news.
    pub(crate) async fn watch(&self, label: &str, since: u32) -> WindowNews {
        let Some(mut news) = self.lock().get(label).map(|open| open.news.subscribe()) else {
            return WindowNews::FIRST;
        };
        // Either way what is there now is right.
        let _ = timeout(LONGEST_WATCH, news.wait_for(|news| news.version != since)).await;
        if let Some(window) = self.lock().get_mut(label) {
            window.heard = Some(Instant::now());
        }
        *news.borrow_and_update()
    }

    fn lock(&self) -> MutexGuard<'_, BTreeMap<String, Open>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn tell(window: &Open, change: impl FnOnce(&mut WindowNews)) {
    window.news.send_modify(|news| {
        change(news);
        news.version = news.version.wrapping_add(1);
    });
}

fn count(open: &BTreeMap<String, Open>) {
    let is_alone = open.len() < 2;
    for window in open.values() {
        if window.news.borrow().is_alone != is_alone {
            tell(window, |news| news.is_alone = is_alone);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn windows(labels: &[&str]) -> Windows {
        let windows = Windows::default();
        labels.iter().for_each(|label| windows.add(label));
        windows
    }

    fn news(windows: &Windows, label: &str) -> WindowNews {
        tauri::async_runtime::block_on(windows.watch(label, 0))
    }

    #[test]
    fn should_tell_the_others_of_a_change_and_not_who_made_it() {
        let windows = windows(&["main", "window-2", "window-3"]);

        windows.changed("window-2");

        let changes = |label| news(&windows, label).changes;
        assert_eq!(changes("main"), 1);
        assert_eq!(changes("window-2"), 0);
        assert_eq!(changes("window-3"), 1);
    }

    #[test]
    fn should_answer_once_something_is_new() {
        let windows = windows(&["main", "window-2"]);
        let before = news(&windows, "main");
        assert!(!before.is_alone);

        let after = tauri::async_runtime::block_on(async {
            let (after, ()) = tokio::join!(windows.watch("main", before.version), async {
                windows.remove("window-2");
            });
            after
        });

        assert!(after.is_alone);
        assert_ne!(after.version, before.version);
    }

    #[test]
    fn should_ask_the_page_of_a_window_that_is_not_the_last() {
        let windows = windows(&["main", "window-2"]);
        assert_eq!(windows.close("window-2"), Close::Now, "no page is there");

        news(&windows, "window-2");

        assert_eq!(windows.close("window-2"), Close::Asked);
        assert_eq!(news(&windows, "window-2").closings, 1);
        assert_eq!(news(&windows, "main").closings, 0);
    }

    #[test]
    fn should_keep_the_last_of_two_that_end_at_once() {
        let windows = windows(&["main", "window-2"]);

        assert!(windows.leave("main"));
        assert!(!windows.leave("window-2"));
        assert_eq!(windows.close("window-2"), Close::Last);
        assert!(news(&windows, "window-2").is_alone);
    }
}
