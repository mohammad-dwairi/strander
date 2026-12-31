//! How Strander runs a program that ends by itself, such as Git: how much it may say, and how long it may take.

use std::io;
use std::process::Stdio;
use std::sync::{Arc, Mutex, PoisonError};
use std::time::Duration;

use tokio::io::{AsyncRead, AsyncReadExt, AsyncWriteExt};
use tokio::process::{Child, Command};
use tokio::task::JoinHandle;
use tokio::time::timeout;

/// How much of what a program says of its failure is read, in bytes.
const LONGEST_FAILURE: usize = 1024 * 1024;

/// How long what it wrote last may take to arrive after its end. A program that it left behind can hold its output open.
const LAST_WORDS: Duration = Duration::from_millis(500);

/// How long a program that took too long may take to end, such as Git, which removes its lock of the repository first.
const LAST_STEPS: Duration = Duration::from_secs(2);

/// Where a program looks for others on a Mac: an app that the Finder starts is told of the system's own alone.
#[cfg(target_os = "macos")]
pub(crate) const PATH: &str = "/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/opt/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";

/// What a program did.
#[derive(Debug)]
pub(crate) struct Done {
    pub(crate) is_well: bool,
    /// Whether it had more to say than was read.
    pub(crate) is_cut: bool,
    pub(crate) output: Vec<u8>,
    pub(crate) errors: Vec<u8>,
}

/// Why a program did not come to its end.
#[derive(Debug)]
pub(crate) enum Failed {
    Missing,
    TooSlow,
    System(String),
}

/// Runs a program with `input`, and waits for its end. After `time` it is ended, with what it started, and once it has said
/// `limit` bytes nobody listens any more.
pub(crate) async fn run(
    mut command: Command,
    input: Option<Vec<u8>>,
    time: Duration,
    limit: usize,
) -> Result<Done, Failed> {
    command.stdin(if input.is_some() {
        Stdio::piped()
    } else {
        Stdio::null()
    });
    command.stdout(Stdio::piped()).stderr(Stdio::piped());
    // With the programs that it starts, so that all of them can be ended.
    #[cfg(unix)]
    command.process_group(0);
    command.kill_on_drop(true);
    let mut child = command.spawn().map_err(|error| {
        if error.kind() == io::ErrorKind::NotFound {
            Failed::Missing
        } else {
            Failed::System(error.to_string())
        }
    })?;
    if let (Some(mut stdin), Some(input)) = (child.stdin.take(), input) {
        // It can end before it has read all of it, and says why itself.
        tokio::spawn(async move { stdin.write_all(&input).await });
    }
    let output = Reading::start(child.stdout.take(), limit);
    let errors = Reading::start(child.stderr.take(), LONGEST_FAILURE);
    let Ok(status) = timeout(time, child.wait()).await else {
        end(&mut child).await;
        return Err(Failed::TooSlow);
    };
    let status = status.map_err(|error| Failed::System(error.to_string()))?;
    let (output, is_cut) = output.end().await;
    let (errors, _) = errors.end().await;
    Ok(Done {
        is_well: status.success(),
        is_cut,
        output,
        errors,
    })
}

/// Ends a program, and the ones that it started.
async fn end(child: &mut Child) {
    #[cfg(unix)]
    if let Some(group) = child.id().and_then(|id| i32::try_from(id).ok()) {
        use nix::sys::signal::{Signal, killpg};
        use nix::unistd::Pid;

        let _ = killpg(Pid::from_raw(group), Signal::SIGTERM);
        let _ = timeout(LAST_STEPS, child.wait()).await;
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

/// What a program wrote for a terminal, without the signs that colour it or move the cursor.
pub(crate) fn words(bytes: &[u8]) -> String {
    let text = String::from_utf8_lossy(bytes).replace("\r\n", "\n");
    let mut plain = String::with_capacity(text.len());
    let mut signs = text.chars();
    while let Some(sign) = signs.next() {
        match sign {
            '\u{1b}' => {
                if signs.next() == Some('[') {
                    signs.find(|sign| ('@'..='~').contains(sign));
                }
            }
            // A line that is written over, as the progress of a push is.
            '\r' => plain.truncate(plain.rfind('\n').map_or(0, |end| end + 1)),
            '\n' | '\t' => plain.push(sign),
            sign if sign.is_control() => {}
            sign => plain.push(sign),
        }
    }
    plain
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(unix)]
    #[tokio::test]
    async fn should_let_a_program_tidy_up_that_took_too_long() {
        let folder = tempfile::tempdir().unwrap();
        let mut command = Command::new("sh");
        command.current_dir(folder.path()).args([
            "-c",
            "trap 'sleep 0.1; rm lock; exit' TERM; touch lock; sleep 60 & wait",
        ]);

        let ran = run(command, None, Duration::from_millis(500), 0).await;

        assert!(matches!(ran, Err(Failed::TooSlow)));
        assert!(!folder.path().join("lock").exists());
    }

    #[test]
    fn should_leave_out_what_only_a_terminal_reads() {
        let said = "\u{1b}[31merror\u{1b}[0m: no\r\nCounting 10%\rCounting 100%\ndone\u{7}\n";

        assert_eq!(words(said.as_bytes()), "error: no\nCounting 100%\ndone\n");
    }
}
