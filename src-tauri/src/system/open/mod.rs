//! What is opened outside of Strander, always because the person asked for it: a file in the app for its kind or in one that they
//! choose, and a page of the web in their browser.

mod app;
mod browser;
mod file;

use std::ffi::OsStr;
use std::io;
use std::process::{Command, Stdio};

pub use app::{Apps, AppsOfFile, InstalledApp};
pub use browser::Browser;
pub use file::FileOpener;

/// The program of the system that hands something to another app.
const OPENER: &str = if cfg!(target_os = "macos") {
    "/usr/bin/open"
} else {
    "xdg-open"
};

/// The one place that starts it, and says whether an app took what it was given. No shell reads the arguments. Whoever calls this
/// makes them, so that what is opened is never taken for an option: a path starts at the root, and an address with `http`.
fn hand_over(arguments: impl IntoIterator<Item = impl AsRef<OsStr>>) -> io::Result<bool> {
    let status = Command::new(OPENER)
        .args(arguments)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()?;
    Ok(status.success())
}
