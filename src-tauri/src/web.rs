//! The pages of GitHub that the person opens in their own browser. The page can ask for one, and never names an address.

use std::io;
use std::process::{Command, Stdio};

use strander_core::github::GitHubRepository;

/// Where GitHub gives `gh` to everybody.
const GH: &str = "https://cli.github.com";

type Open = dyn Fn(&str) -> io::Result<bool> + Send + Sync;

/// The person's browser.
pub struct Browser(Box<Open>);

impl Browser {
    /// Opens an address with `open`, which says whether an app took it.
    pub fn new(open: impl Fn(&str) -> io::Result<bool> + Send + Sync + 'static) -> Self {
        Self(Box::new(open))
    }

    /// Opens it as a click in any other app does.
    pub fn of_system() -> Self {
        // What another app would do is nothing that the tests of the built app see.
        if cfg!(feature = "e2e") {
            return Self::new(|_| Ok(true));
        }
        Self::new(open)
    }

    /// Shows a pull request of a repository, or the list of them.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub fn show(&self, repository: &GitHubRepository, number: Option<u32>) -> io::Result<bool> {
        let address = match number {
            Some(number) => format!("https://github.com/{repository}/pull/{number}"),
            None => format!("https://github.com/{repository}/pulls"),
        };
        (self.0)(&address)
    }

    /// Shows where to get `gh`.
    ///
    /// # Errors
    ///
    /// Fails when the system cannot be asked.
    pub fn show_gh(&self) -> io::Result<bool> {
        (self.0)(GH)
    }
}

/// The one place that hands an address to the browser. It is made here and starts with `https:`, so it is never taken for an
/// argument, and no shell reads it.
fn open(address: &str) -> io::Result<bool> {
    let program = if cfg!(target_os = "macos") {
        "/usr/bin/open"
    } else {
        "xdg-open"
    };
    let status = Command::new(program)
        .arg(address)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()?;
    Ok(status.success())
}
