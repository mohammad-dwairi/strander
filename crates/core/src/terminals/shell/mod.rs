//! Which shell a terminal runs, and where.

use std::io::{Read, Write};
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::Duration;

use portable_pty::{ChildKiller, CommandBuilder, MasterPty, PtySize, native_pty_system};

use super::output::Output;
use super::{Size, TerminalError, program_name};
use crate::foundation::config::OWN_VARIABLES;

/// How long a shell that was told to end may take, before it is ended without its consent.
const GRACE: Duration = Duration::from_secs(2);

/// How long what a shell wrote last may take to arrive after its end.
const LAST_WORDS: Duration = Duration::from_millis(100);

/// The language of the letters, for a shell that was given none.
const LETTERS: &str = if cfg!(target_os = "macos") {
    "UTF-8"
} else {
    "C.UTF-8"
};

/// A shell that runs on a terminal of its own.
pub(super) struct Shell {
    output: Arc<Output>,
    master: Mutex<Box<dyn MasterPty + Send>>,
    /// The library types a line end when this is dropped, which would run a line that is half typed. So the thread that
    /// waits for the shell keeps the whole structure until the shell is gone.
    writer: Mutex<Box<dyn Write + Send>>,
    killer: Mutex<Box<dyn ChildKiller + Send + Sync>>,
    process: Option<u32>,
    is_gone: Arc<AtomicBool>,
}

impl Shell {
    /// Starts the shell of the person's account in `folder`, as the one they get in the Mac's own terminal: a login shell,
    /// which reads the files that set `PATH`. It gets `line` once it writes something, so that the line stands after its prompt.
    pub(super) fn start(
        folder: &Path,
        has_locale: bool,
        size: Size,
        line: Option<String>,
    ) -> Result<Arc<Self>, TerminalError> {
        let pair = native_pty_system().openpty(measure(size)).map_err(system)?;
        let mut command = CommandBuilder::new_default_prog();
        command.cwd(folder);
        command.env("TERM", "xterm-256color");
        command.env("COLORTERM", "truecolor");
        command.env("TERM_PROGRAM", "Strander");
        command.env_remove("TERM_PROGRAM_VERSION");
        command.env_remove("TERM_SESSION_ID");
        if !has_locale {
            command.env("LC_CTYPE", LETTERS);
        }
        for name in OWN_VARIABLES {
            command.env_remove(name);
        }
        let mut reader = pair.master.try_clone_reader().map_err(system)?;
        let writer = pair.master.take_writer().map_err(system)?;
        let mut child = pair.slave.spawn_command(command).map_err(system)?;
        // While this end is open here, the other one never tells that the shell has gone.
        drop(pair.slave);

        let shell = Arc::new(Self {
            output: Arc::default(),
            master: Mutex::new(pair.master),
            writer: Mutex::new(writer),
            killer: Mutex::new(child.clone_killer()),
            process: child.process_id(),
            is_gone: Arc::default(),
        });

        // Threads of their own, because both wait as long as the shell lives.
        let output = Arc::clone(&shell.output);
        let is_gone = Arc::clone(&shell.is_gone);
        let mut first = line.map(|line| (Arc::clone(&shell), line + "\r"));
        let (all_read, is_all_read) = std::sync::mpsc::channel::<()>();
        thread::spawn(move || {
            let mut bytes = vec![0; 64 * 1024];
            while let Ok(count @ 1..) = reader.read(&mut bytes) {
                // After the terminal is closed it is read for nobody. A Mac keeps a shell until all that it wrote is read,
                // so one that nobody reads any more would never be gone.
                if !output.add(&bytes[..count]) && is_gone.load(Ordering::Acquire) {
                    break;
                }
                if let Some((shell, line)) = first.take()
                    && let Err(error) = shell.write(line.as_bytes())
                {
                    log::warn!("A shell did not get its first line: {error}");
                }
            }
            drop(all_read);
        });
        let waiting = Arc::clone(&shell);
        thread::spawn(move || {
            if let Err(error) = child.wait() {
                log::warn!("Strander does not know how a shell ended: {error}");
            }
            waiting.is_gone.store(true, Ordering::Release);
            // A program that the shell left behind can hold the terminal open, so its end is not waited for.
            let _ = is_all_read.recv_timeout(LAST_WORDS);
            waiting.output.end();
        });
        Ok(shell)
    }

    pub(super) async fn read(&self) -> Vec<u8> {
        self.output.take().await
    }

    pub(super) fn write(&self, bytes: &[u8]) -> Result<(), TerminalError> {
        lock(&self.writer).write_all(bytes).map_err(system)
    }

    pub(super) fn resize(&self, size: Size) -> Result<(), TerminalError> {
        lock(&self.master).resize(measure(size)).map_err(system)
    }

    /// Whether another program than the shell has the terminal.
    #[cfg(unix)]
    pub(super) fn is_busy(&self) -> bool {
        let leader = lock(&self.master).process_group_leader();
        !self.is_gone.load(Ordering::Acquire)
            && leader.is_some_and(|leader| u32::try_from(leader).ok() != self.process)
    }

    /// The name of the program that has the terminal.
    #[cfg(unix)]
    pub(super) fn program(&self) -> Option<String> {
        let leader = lock(&self.master).process_group_leader()?;
        program_name::name(leader)
    }

    #[cfg(not(unix))]
    pub(super) fn program(&self) -> Option<String> {
        None
    }

    /// Only Unix tells which program has a terminal.
    #[cfg(not(unix))]
    pub(super) fn is_busy(&self) -> bool {
        false
    }

    /// Hangs up: the shell ends, and tells the programs that it started. One that does not end is ended.
    pub(super) fn end(self: Arc<Self>) {
        self.output.end();
        self.signal();
        thread::spawn(move || {
            thread::sleep(GRACE);
            self.force();
        });
    }

    fn signal(&self) {
        if self.is_gone.load(Ordering::Acquire) {
            return;
        }
        if let Err(error) = lock(&self.killer).kill() {
            log::warn!("A shell could not be told to end: {error}");
        }
    }

    #[cfg(unix)]
    fn force(&self) {
        use nix::sys::signal::{Signal, kill};
        use nix::unistd::Pid;

        let process = self.process.and_then(|process| i32::try_from(process).ok());
        if let (false, Some(process)) = (self.is_gone.load(Ordering::Acquire), process)
            && let Err(error) = kill(Pid::from_raw(process), Signal::SIGKILL)
        {
            log::warn!("A shell could not be ended: {error}");
        }
    }

    #[cfg(not(unix))]
    fn force(&self) {
        self.signal();
    }
}

fn measure(size: Size) -> PtySize {
    PtySize {
        cols: size.columns.0,
        rows: size.rows.0,
        pixel_width: 0,
        pixel_height: 0,
    }
}

fn system(error: impl std::fmt::Display) -> TerminalError {
    TerminalError::System(error.to_string())
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}
