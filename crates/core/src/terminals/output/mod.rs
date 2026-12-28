//! What a terminal wrote and nobody has read yet.

use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};

use tokio::sync::Notify;

/// The most bytes that wait to be read. A program that writes more waits, as it does for any slow terminal.
const MOST: usize = 1024 * 1024;

/// The most bytes of one read.
const AT_ONCE: usize = 256 * 1024;

/// What a terminal wrote and nobody has read yet: one thread adds to it, and a task takes from it.
#[derive(Debug, Default)]
pub(super) struct Output {
    state: Mutex<State>,
    /// Told when there is something to read, or nothing more will come.
    changed: Notify,
    /// Told when there is room again.
    taken: Condvar,
}

#[derive(Debug, Default)]
struct State {
    waiting: Vec<u8>,
    has_ended: bool,
}

impl Output {
    /// Adds `bytes` once there is room. Tells whether anybody still wants more.
    pub(super) fn add(&self, bytes: &[u8]) -> bool {
        let mut state = self
            .taken
            .wait_while(self.lock(), |state| {
                state.waiting.len() >= MOST && !state.has_ended
            })
            .unwrap_or_else(PoisonError::into_inner);
        if state.has_ended {
            return false;
        }
        state.waiting.extend_from_slice(bytes);
        drop(state);
        self.changed.notify_waiters();
        true
    }

    /// Nothing more comes. What waits can still be read.
    pub(super) fn end(&self) {
        self.lock().has_ended = true;
        self.changed.notify_waiters();
        self.taken.notify_all();
    }

    /// What was added since the last call, once there is something, or nothing after the end.
    pub(super) async fn take(&self) -> Vec<u8> {
        loop {
            // Made before the look at the state, so that no change between the two is missed.
            let changed = self.changed.notified();
            {
                let mut state = self.lock();
                if !state.waiting.is_empty() {
                    let rest = state.waiting.len().min(AT_ONCE);
                    let rest = state.waiting.split_off(rest);
                    let taken = std::mem::replace(&mut state.waiting, rest);
                    self.taken.notify_all();
                    return taken;
                }
                if state.has_ended {
                    return Vec::new();
                }
            }
            changed.await;
        }
    }

    fn lock(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Arc;
    use std::thread;
    use std::time::Duration;

    use super::*;

    #[tokio::test]
    async fn should_give_what_was_added_in_order_and_then_the_end() {
        let output = Output::default();
        assert!(output.add(b"one "));
        assert!(output.add(b"two"));
        output.end();

        assert_eq!(output.take().await, b"one two");
        assert_eq!(output.take().await, b"");
        assert!(!output.add(b"late"));
        assert_eq!(output.take().await, b"");
    }

    #[tokio::test]
    async fn should_wait_until_something_is_added() {
        let output = Arc::new(Output::default());
        let adding = Arc::clone(&output);
        let thread = thread::spawn(move || {
            thread::sleep(Duration::from_millis(50));
            adding.add(b"late")
        });

        assert_eq!(output.take().await, b"late");
        assert!(thread.join().unwrap());
    }

    #[tokio::test]
    async fn should_hold_a_program_that_writes_faster_than_it_is_read_and_lose_nothing() {
        let output = Arc::new(Output::default());
        let adding = Arc::clone(&output);
        let sent: Vec<u8> = (0..3 * MOST).map(|at| (at % 251) as u8).collect();
        let expected = sent.clone();
        let thread = thread::spawn(move || {
            for part in sent.chunks(64 * 1024) {
                assert!(adding.add(part));
            }
            adding.end();
        });
        thread::sleep(Duration::from_millis(50));
        assert!(output.lock().waiting.len() <= MOST + 64 * 1024);

        let mut read = Vec::new();
        loop {
            let part = output.take().await;
            assert!(part.len() <= AT_ONCE);
            if part.is_empty() {
                break;
            }
            read.extend(part);
        }

        assert!(read == expected);
        thread.join().unwrap();
    }

    #[test]
    fn should_let_a_program_that_waits_go_when_the_terminal_ends() {
        let output = Arc::new(Output::default());
        output.add(&vec![0; MOST]);
        let adding = Arc::clone(&output);
        let thread = thread::spawn(move || adding.add(b"more"));
        thread::sleep(Duration::from_millis(50));

        output.end();

        assert!(!thread.join().unwrap());
    }
}
