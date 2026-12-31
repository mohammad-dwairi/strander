//! The windows that are open beside each other. All of them are alike, and work on the same records.
//!
//! Each one has a page of its own, which asks here for its news: whether another window changed something, and whether the
//! person wants to close it. A window that is not the last one ends when it is closed, so its page saves what is typed and
//! asks the person first when something would be lost. The last one is closed as `closing` says.
//!
//! Which ones are open is kept in a file, so that the next launch opens them again. What was open in each of them its page
//! keeps by itself, and its size and its place `position`.

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use strander_core::foundation::local_files;
use strander_core::foundation::values::Id;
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
    /// What the person asked for outside of this window, such as by a notification, which this window is to show. It is told once.
    shows: Option<Shown>,
}

/// What a window is to show, because of a press on a notification, in the menu bar or in another window.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(tag = "is", rename_all = "lowercase")]
#[ts(export)]
pub enum Shown {
    /// The reminders, and which one when it is about one alone.
    Reminders {
        #[ts(type = "string | null")]
        id: Option<Id>,
    },
    /// The AI apps that wait for the person.
    Agents,
    /// Whether there is a newer Strander.
    Update,
    /// Home, or an item that is there.
    Home {
        #[ts(type = "string | null")]
        id: Option<Id>,
    },
    /// One of its terminals.
    Terminal {
        #[ts(type = "string")]
        id: Id,
    },
}

impl WindowNews {
    const FIRST: Self = Self {
        version: 1,
        changes: 0,
        closings: 0,
        is_alone: true,
        shows: None,
    };
}

/// What happens to a window that the person closes.
#[derive(Debug, PartialEq, Eq)]
pub(super) enum Close {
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
    /// The workspace that it is for alone. Its page says so, and any other window leads to Home.
    only: Option<Id>,
}

/// The label of the first window. The capability names it, and the others by [`BESIDE`].
pub(super) const MAIN: &str = "main";

/// What the labels of the other windows start with, before a number from 2 on. The place of each is kept by its label.
pub(super) const BESIDE: &str = "window-";

/// How many windows a launch opens again.
const MOST: usize = 50;

const FILE: &str = "windows.json";
const VERSION: u64 = 1;

/// What the file says: the labels of the windows that were open last.
#[derive(Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Kept {
    version: u64,
    windows: BTreeSet<String>,
}

/// Every open window, by its label.
#[derive(Default)]
pub struct Windows {
    open: Mutex<BTreeMap<String, Open>>,
    /// Where the labels are kept, or nothing where no launch opens them again.
    file: Option<PathBuf>,
}

impl Windows {
    /// The windows of an app, and the labels of those that were open when it ended, or that of the first one.
    ///
    /// A file that cannot be read is left as it is, and nothing is kept then.
    pub(super) fn kept_in(folder: &Path) -> (Self, Vec<String>) {
        let path = folder.join(FILE);
        let (kept, file) = match local_files::read::<Kept>(&path, VERSION) {
            Ok(kept) => (kept.map(|kept| kept.windows), Some(path)),
            Err(error) => {
                log::error!("Which windows were open could not be read: {error}");
                (None, None)
            }
        };
        let mut labels: Vec<_> = (kept.into_iter().flatten())
            .filter(|label| is_label(label))
            .take(MOST)
            .collect();
        if labels.is_empty() {
            labels.push(MAIN.to_owned());
        }
        let windows = Self {
            open: Mutex::default(),
            file,
        };
        (windows, labels)
    }

    /// Keeps which windows are open now.
    pub(super) fn keep(&self) {
        self.write(&self.lock());
    }

    /// It is written before anything goes on, because the app can end right after. It is one short line for each window.
    fn write(&self, open: &BTreeMap<String, Open>) {
        let Some(path) = &self.file else { return };
        let kept = Kept {
            version: VERSION,
            windows: open.keys().cloned().collect(),
        };
        if let Err(error) = local_files::write(path, &kept) {
            log::error!("Which windows are open could not be kept: {error}");
        }
    }

    pub(super) fn add(&self, label: &str) {
        let mut open = self.lock();
        let window = Open {
            news: watch::Sender::new(WindowNews::FIRST),
            heard: None,
            only: None,
        };
        open.insert(label.to_owned(), window);
        count(&open);
    }

    /// Forgets a window that is gone. It is not taken out of the file, because the end of the app ends every window.
    pub(super) fn remove(&self, label: &str) {
        let mut open = self.lock();
        if open.remove(label).is_some() {
            count(&open);
        }
    }

    /// Whether a window is there and is not about to end.
    pub(crate) fn has(&self, label: &str) -> bool {
        self.lock().contains_key(label)
    }

    /// Forgets a window that is about to end, unless it is the last one. Two that end at once never both do.
    pub(crate) fn leave(&self, label: &str) -> bool {
        let mut open = self.lock();
        let is_last = open.len() < 2;
        if !is_last {
            open.remove(label);
            count(&open);
            self.write(&open);
        }
        !is_last
    }

    /// The person closes a window.
    pub(super) fn close(&self, label: &str) -> Close {
        let mut open = self.lock();
        if open.len() < 2 {
            return Close::Last;
        }
        let Some(window) = open.get(label) else {
            return Close::Now;
        };
        let is_heard = window.news.receiver_count() > 0
            || window.heard.is_some_and(|heard| heard.elapsed() < PATIENCE);
        if !is_heard {
            open.remove(label);
            count(&open);
            self.write(&open);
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
        let mut open = self.lock();
        let told = *news.borrow_and_update();
        if let Some(window) = open.get_mut(label) {
            window.heard = Some(Instant::now());
            // A page that is loaded again does not go there once more. It is no news for the page that it is gone.
            window.news.send_modify(|news| news.shows = None);
        }
        told
    }

    /// Keeps which workspace a window is for alone, or that it is for none.
    pub(crate) fn note(&self, label: &str, only: Option<Id>) {
        if let Some(window) = self.lock().get_mut(label) {
            window.only = only;
        }
    }

    /// The labels of the windows that are for a workspace alone, or of those that lead to Home.
    pub(super) fn only_for(&self, workspace: Option<Id>) -> Vec<String> {
        let open = self.lock();
        let those = open.iter().filter(|(_, window)| window.only == workspace);
        those.map(|(label, _)| label.clone()).collect()
    }

    /// Has the page of a window show something.
    pub(super) fn show(&self, label: &str, shown: Shown) {
        if let Some(window) = self.lock().get(label) {
            tell(window, |news| news.shows = Some(shown));
        }
    }

    fn lock(&self) -> MutexGuard<'_, BTreeMap<String, Open>> {
        self.open.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

/// Whether Strander gives a window that label.
fn is_label(label: &str) -> bool {
    label == MAIN
        || label
            .strip_prefix(BESIDE)
            .and_then(|number| number.parse::<u32>().ok())
            .is_some_and(|number| number > 1 && label == format!("{BESIDE}{number}"))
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
    fn should_have_one_window_show_something_once() {
        let windows = windows(&["main", "window-2"]);

        windows.show("window-2", Shown::Agents);

        assert_eq!(news(&windows, "main").shows, None);
        assert_eq!(news(&windows, "window-2").shows, Some(Shown::Agents));
        assert_eq!(news(&windows, "window-2").shows, None);
    }

    #[test]
    fn should_tell_the_window_of_a_workspace_from_those_that_lead_home() {
        let windows = windows(&["main", "window-2", "window-3"]);
        let [acme, family] = [Id::new(), Id::new()];

        windows.note("window-2", Some(acme));
        windows.note("window-3", Some(family));
        windows.note("window-3", None);

        assert_eq!(windows.only_for(Some(acme)), ["window-2"]);
        assert_eq!(windows.only_for(None), ["main", "window-3"]);
        assert!(windows.only_for(Some(family)).is_empty());
    }

    #[test]
    fn should_ask_the_page_of_a_window_that_is_not_the_last() {
        let windows = windows(&["main", "window-2"]);
        assert_eq!(windows.close("window-2"), Close::Now, "no page is there");
        windows.add("window-2");

        news(&windows, "window-2");

        assert_eq!(windows.close("window-2"), Close::Asked);
        assert_eq!(news(&windows, "window-2").closings, 1);
        assert_eq!(news(&windows, "main").closings, 0);
    }

    #[test]
    fn should_open_the_windows_again_that_nobody_closed() {
        let folder = tempfile::tempdir().unwrap();
        let labels = || Windows::kept_in(folder.path()).1;
        let (windows, first) = Windows::kept_in(folder.path());
        assert_eq!(first, ["main"]);
        for label in ["main", "window-2", "window-3", "window-4"] {
            windows.add(label);
        }
        windows.keep();
        assert_eq!(labels(), ["main", "window-2", "window-3", "window-4"]);

        // The person closes these two, and then the app ends with the others.
        assert!(windows.leave("main"));
        assert_eq!(windows.close("window-3"), Close::Now);
        windows.remove("window-2");
        windows.remove("window-4");

        assert_eq!(labels(), ["window-2", "window-4"]);
    }

    #[test]
    fn should_open_no_window_that_it_never_had_and_write_over_no_newer_file() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join(FILE);
        let strange =
            r#"{"version": 1, "windows": ["window-1", "window-02", "window-2", "../main", ""]}"#;
        std::fs::write(&path, strange).unwrap();
        assert_eq!(Windows::kept_in(folder.path()).1, ["window-2"]);

        let newer = r#"{"version": 2, "windows": {}}"#;
        std::fs::write(&path, newer).unwrap();
        let (windows, labels) = Windows::kept_in(folder.path());
        assert_eq!(labels, ["main"]);
        windows.add("main");
        windows.keep();
        assert_eq!(std::fs::read_to_string(&path).unwrap(), newer);
    }

    #[test]
    fn should_keep_the_last_of_two_that_end_at_once() {
        let windows = windows(&["main", "window-2"]);

        assert!(windows.leave("main"));
        assert!(!windows.leave("window-2"));
        assert!(!windows.has("main"));
        assert!(windows.has("window-2"));
        assert_eq!(windows.close("window-2"), Close::Last);
        assert!(news(&windows, "window-2").is_alone);
    }
}
