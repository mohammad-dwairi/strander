//! The pages of GitHub that the person opens in their own browser. The page can ask for one, and never names an address.

use std::io;

use strander_core::foundation::values::GitHubRepository;

use super::hand_over;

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
        Self::new(|address| hand_over([address]))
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
