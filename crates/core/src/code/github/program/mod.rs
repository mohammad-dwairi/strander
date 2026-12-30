//! `gh` as a program: which one it is, and what it is given.

use std::path::{Path, PathBuf};
use std::time::Duration;

use tokio::process::Command;

use super::failure::GitHubError;
use crate::foundation::config::OWN_VARIABLES;
use crate::foundation::programs;
use crate::foundation::programs::{Done, Failed};

/// How long one question may take.
const TIME: Duration = Duration::from_secs(60);

/// How much is read of an answer, in bytes.
const LONGEST_ANSWER: usize = 16 * 1024 * 1024;

/// Where `gh` is on a Mac: from Homebrew, from GitHub's own installer or from MacPorts.
#[cfg(target_os = "macos")]
const PLACES: [&str; 3] = [
    "/opt/homebrew/bin/gh",
    "/usr/local/bin/gh",
    "/opt/local/bin/gh",
];

/// What would lead `gh` to another server or repository, or make it tell more than was asked.
const NOT_FOR_IT: [&str; 8] = [
    "GH_HOST",
    "GH_REPO",
    "GH_DEBUG",
    "DEBUG",
    "GH_FORCE_TTY",
    "CLICOLOR_FORCE",
    "GH_ENTERPRISE_TOKEN",
    "GITHUB_ENTERPRISE_TOKEN",
];

pub(super) struct Program(PathBuf);

impl Program {
    /// The one that the person installed.
    #[cfg(target_os = "macos")]
    pub(super) fn usual() -> Option<Self> {
        let place = PLACES.into_iter().find(|place| Path::new(place).is_file());
        place.map(|place| Self(place.into()))
    }

    #[cfg(not(target_os = "macos"))]
    pub(super) fn usual() -> Option<Self> {
        Some(Self("gh".into()))
    }

    pub(super) fn at(program: PathBuf) -> Self {
        Self(program)
    }

    /// Asks GitHub something with `gh api`, and waits for the answer.
    pub(super) async fn run(
        &self,
        args: &[&str],
        input: Option<Vec<u8>>,
    ) -> Result<Done, GitHubError> {
        let ran = programs::run(self.command(args), input, TIME, LONGEST_ANSWER);
        ran.await.map_err(|failed| match failed {
            Failed::Missing => GitHubError::NoGh,
            Failed::TooSlow => GitHubError::TooSlow,
            Failed::System(cause) => GitHubError::System(cause),
        })
    }

    fn command(&self, args: &[&str]) -> Command {
        let mut command = Command::new(&self.0);
        // In no codebase, so that nothing in one says what it does.
        command.current_dir(Path::new("/"));
        for name in OWN_VARIABLES.iter().chain(&NOT_FOR_IT) {
            command.env_remove(name);
        }
        // Nobody can answer a question here, and nothing else goes over the network: no look for a newer one, and no word to
        // its makers on how it is used.
        command.env("GH_PROMPT_DISABLED", "1");
        command.env("GH_NO_UPDATE_NOTIFIER", "1");
        command.env("GH_NO_EXTENSION_UPDATE_NOTIFIER", "1");
        command.env("GH_TELEMETRY", "false");
        command.env("GH_SPINNER_DISABLED", "1");
        command.env("GH_PAGER", "cat");
        command.env("NO_COLOR", "1");
        #[cfg(target_os = "macos")]
        command.env("PATH", programs::PATH);
        command.args(["api", "--hostname", "github.com"]);
        command.args(args);
        command
    }
}
