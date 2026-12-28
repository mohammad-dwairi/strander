//! Git as a program: which one it is, what it is given, and how long it may take.

use std::path::Path;
use std::time::Duration;

use tokio::process::Command;

use super::failure::GitError;
use crate::foundation::config::OWN_VARIABLES;
use crate::foundation::programs;
use crate::foundation::programs::{Done, Failed};

/// How much Git may say about the files that were changed, in bytes.
pub(super) const LONGEST_LIST: usize = 8 * 1024 * 1024;

/// How much of anything else that it says is read.
const LONGEST_ANSWER: usize = 1024 * 1024;

/// How long Git may take for what it does on this Mac. A hook can run every test of a codebase.
const AT_HOME: Duration = Duration::from_secs(10 * 60);

/// How long it may take to read something, which nobody waits for that long.
const READING: Duration = Duration::from_secs(60);

/// How long what goes over the network may take.
const NETWORK: Duration = Duration::from_secs(30 * 60);

/// Where Git is on a Mac. The one in `/usr/bin` only stands in for the tools of Apple: without these it asks the person to
/// install them, each time that it is started.
#[cfg(target_os = "macos")]
const PLACES: [&str; 5] = [
    "/opt/homebrew/bin/git",
    "/usr/local/bin/git",
    "/opt/local/bin/git",
    "/Library/Developer/CommandLineTools/usr/bin/git",
    "/Applications/Xcode.app/Contents/Developer/usr/bin/git",
];

/// Variables of another Git that started Strander, such as from a hook, which would lead this one to another repository.
const OF_ANOTHER: [&str; 9] = [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_COMMON_DIR",
    "GIT_OBJECT_DIRECTORY",
    "GIT_ALTERNATE_OBJECT_DIRECTORIES",
    "GIT_NAMESPACE",
    "GIT_PREFIX",
    "GIT_CEILING_DIRECTORIES",
];

impl Done {
    /// What Git did, unless it failed.
    pub(super) fn well(self) -> Result<Self, GitError> {
        if self.is_well {
            Ok(self)
        } else {
            Err(self.into())
        }
    }
}

/// A Git that is ready to run in a folder.
#[derive(Debug, Clone)]
pub(super) struct Git {
    folder: std::path::PathBuf,
    program: &'static str,
    /// Settings that are for this run alone.
    settings: Vec<String>,
    is_reading: bool,
    time: Duration,
    limit: usize,
    input: Option<Vec<u8>>,
}

impl Git {
    /// For what the person asked for. It runs the hooks of the repository, and whatever else its settings name.
    pub(super) fn acting(folder: &Path) -> Result<Self, GitError> {
        Ok(Self {
            folder: folder.to_owned(),
            program: program().ok_or(GitError::Missing)?,
            settings: Vec::new(),
            is_reading: false,
            time: AT_HOME,
            limit: LONGEST_ANSWER,
            input: None,
        })
    }

    /// For what is read while the person looks at the codebase. The settings that came with a repository name no program for
    /// it, and nothing is written into Git's own folder.
    pub(super) async fn reading(folder: &Path) -> Result<Self, GitError> {
        let mut git = Self {
            is_reading: true,
            time: READING,
            settings: vec!["core.fsmonitor=false".into()],
            ..Self::acting(folder)?
        };
        // A filter is a program that changes a file on its way into the repository. The person's own ones stay.
        let list = [
            "config",
            "--null",
            "--show-scope",
            "--includes",
            "--name-only",
            "--get-regexp",
            r"^filter\..*\.(clean|smudge|process|required)$",
        ];
        let output = git.run(&list).await?.output;
        let mut parts = output.split(|byte| *byte == 0).map(String::from_utf8_lossy);
        while let (Some(scope), Some(name)) = (parts.next(), parts.next()) {
            if !matches!(&*scope, "system" | "global") {
                let value = if name.ends_with(".required") {
                    "false"
                } else {
                    ""
                };
                git.settings.push(format!("{name}={value}"));
            }
        }
        Ok(git)
    }

    pub(super) fn over_the_network(self) -> Self {
        Self {
            time: NETWORK,
            ..self
        }
    }

    pub(super) fn limit(self, limit: usize) -> Self {
        Self { limit, ..self }
    }

    pub(super) fn input(self, input: Vec<u8>) -> Self {
        Self {
            input: Some(input),
            ..self
        }
    }

    /// Runs Git with `args`, and waits for its end.
    pub(super) async fn run(&self, args: &[&str]) -> Result<Done, GitError> {
        let ran = programs::run(
            self.command(args),
            self.input.clone(),
            self.time,
            self.limit,
        );
        ran.await.map_err(|failed| match failed {
            Failed::Missing => GitError::Missing,
            Failed::TooSlow => GitError::TooSlow,
            Failed::System(cause) => GitError::System(cause),
        })
    }

    fn command(&self, args: &[&str]) -> Command {
        let mut command = Command::new(self.program);
        command.current_dir(&self.folder);
        for name in OWN_VARIABLES.iter().chain(&OF_ANOTHER) {
            command.env_remove(name);
        }
        // Never a repository around this folder.
        if let Some(above) = self.folder.parent() {
            command.env("GIT_CEILING_DIRECTORIES", above);
        }
        if self.is_reading {
            command.env("GIT_OPTIONAL_LOCKS", "0");
            // A part of the repository that is still at the remote stays there: to get it starts what the settings name.
            command.env("GIT_NO_LAZY_FETCH", "1");
            command.env("GIT_ALLOW_PROTOCOL", "none");
        }
        // Nobody can answer a question here. Keys and passwords come from the agent and the keychain of the person.
        command.env("GIT_TERMINAL_PROMPT", "0");
        command.env("GIT_EDITOR", "false");
        command.env("SSH_ASKPASS", "false");
        command.env("SSH_ASKPASS_REQUIRE", "force");
        // The reasons for a failure are told by their words.
        command.env_remove("LC_ALL");
        command.env_remove("LANGUAGE");
        command.env("LC_MESSAGES", "C");
        #[cfg(target_os = "macos")]
        command.env("PATH", programs::PATH).env("LC_CTYPE", "UTF-8");
        // A name is a name, also with a `*` in it.
        command.args(["--no-pager", "--literal-pathspecs"]);
        for setting in &self.settings {
            command.args(["-c", setting]);
        }
        command.args(args);
        command
    }
}

#[cfg(target_os = "macos")]
fn program() -> Option<&'static str> {
    PLACES.into_iter().find(|place| Path::new(place).is_file())
}

#[cfg(not(target_os = "macos"))]
fn program() -> Option<&'static str> {
    Some("git")
}
