//! Git as a program: which one it is, what it is given, and how long it may take.

use std::io;
use std::path::Path;
use std::process::Stdio;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use tokio::io::{AsyncRead, AsyncReadExt, AsyncWriteExt};
use tokio::process::{Child, Command};
use tokio::task::JoinHandle;
use tokio::time::timeout;

use super::{GitError, LONGEST_ANSWER};
use crate::config::OWN_VARIABLES;

/// How long Git may take for what it does on this Mac. A hook can run every test of a codebase.
const AT_HOME: Duration = Duration::from_secs(10 * 60);
/// How long it may take to read something, which nobody waits for that long.
const READING: Duration = Duration::from_secs(60);
/// How long what goes over the network may take.
const NETWORK: Duration = Duration::from_secs(30 * 60);
/// How long what Git wrote last may take to arrive after its end. A program that it left behind can hold its output open.
const LAST_WORDS: Duration = Duration::from_millis(500);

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

/// Where Git and the hooks look for programs on a Mac: an app that the Finder starts is told of the system's own alone.
#[cfg(target_os = "macos")]
const PATH: &str = "/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/opt/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";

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

/// What Git did.
#[derive(Debug)]
pub(super) struct Done {
    pub(super) is_well: bool,
    /// Whether it had more to say than was read.
    pub(super) is_cut: bool,
    pub(super) output: Vec<u8>,
    pub(super) errors: Vec<u8>,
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
        let mut child = self.command(args).spawn().map_err(|error| {
            if error.kind() == io::ErrorKind::NotFound {
                GitError::Missing
            } else {
                GitError::System(error.to_string())
            }
        })?;
        if let (Some(mut stdin), Some(input)) = (child.stdin.take(), self.input.clone()) {
            // Git can end before it has read all of it, and says why itself.
            tokio::spawn(async move { stdin.write_all(&input).await });
        }
        let output = Reading::start(child.stdout.take(), self.limit);
        let errors = Reading::start(child.stderr.take(), LONGEST_ANSWER);
        let Ok(status) = timeout(self.time, child.wait()).await else {
            end(&mut child);
            return Err(GitError::TooSlow);
        };
        let status = status.map_err(|error| GitError::System(error.to_string()))?;
        let (output, is_cut) = output.end().await;
        let (errors, _) = errors.end().await;
        Ok(Done {
            is_well: status.success(),
            is_cut,
            output,
            errors,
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
        command.env("PATH", PATH).env("LC_CTYPE", "UTF-8");
        // A name is a name, also with a `*` in it.
        command.args(["--no-pager", "--literal-pathspecs"]);
        for setting in &self.settings {
            command.args(["-c", setting]);
        }
        command.args(args);
        command.stdin(if self.input.is_some() {
            Stdio::piped()
        } else {
            Stdio::null()
        });
        command.stdout(Stdio::piped()).stderr(Stdio::piped());
        // With the programs that it starts, so that all of them can be ended.
        #[cfg(unix)]
        command.process_group(0);
        command.kill_on_drop(true);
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

/// Ends Git, and the programs that it started.
fn end(child: &mut Child) {
    #[cfg(unix)]
    if let Some(group) = child.id().and_then(|id| i32::try_from(id).ok()) {
        use nix::sys::signal::{Signal, killpg};
        use nix::unistd::Pid;

        let _ = killpg(Pid::from_raw(group), Signal::SIGTERM);
    }
    let _ = child.start_kill();
}

/// What is read of a pipe while the program runs.
struct Reading {
    kept: Arc<Mutex<Vec<u8>>>,
    limit: usize,
    task: JoinHandle<()>,
}

impl Reading {
    /// Reads up to `limit` bytes. The pipe is closed after that, which ends the program.
    fn start(pipe: Option<impl AsyncRead + Unpin + Send + 'static>, limit: usize) -> Self {
        let kept = Arc::<Mutex<Vec<u8>>>::default();
        let own = Arc::clone(&kept);
        let task = tokio::spawn(async move {
            let Some(mut pipe) = pipe else { return };
            let mut bytes = vec![0; 64 * 1024];
            while let Ok(count @ 1..) = pipe.read(&mut bytes).await {
                let mut kept = own.lock().unwrap_or_else(PoisonError::into_inner);
                kept.extend_from_slice(&bytes[..count]);
                if kept.len() > limit {
                    return;
                }
            }
        });
        Self { kept, limit, task }
    }

    /// What was read, and whether there was more.
    async fn end(mut self) -> (Vec<u8>, bool) {
        if timeout(LAST_WORDS, &mut self.task).await.is_err() {
            self.task.abort();
        }
        let mut kept = self.kept.lock().unwrap_or_else(PoisonError::into_inner);
        let is_cut = kept.len() > self.limit;
        kept.truncate(self.limit);
        (std::mem::take(&mut kept), is_cut)
    }
}
