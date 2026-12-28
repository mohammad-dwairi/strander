use std::collections::VecDeque;
use std::sync::{Mutex, PoisonError};
use std::time::{Duration, Instant};

/// The most lines the page may write in any minute.
const PAGE_LINES: usize = 120;

/// The most lines of the core's own in any minute: this many up to `info`, and as many warnings and errors.
pub(super) const CORE_LINES: usize = 300;
const MINUTE: Duration = Duration::from_secs(60);

/// What happens to a line that a limit is asked about.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Admission {
    /// The line is written.
    Write,
    /// The line is dropped, and it is the first of a run of dropped lines, which the log should say once.
    DropFirst,
    /// The line is dropped, like the ones before it.
    Drop,
}

/// How many lines the page may write: at most 120 in any 60 seconds.
#[derive(Debug)]
pub struct PageLimit(LineLimit);

impl PageLimit {
    /// Decides whether a line the page asks to write at `now` is written.
    pub fn admit(&self, now: Instant) -> Admission {
        self.0.admit(now)
    }
}

impl Default for PageLimit {
    fn default() -> Self {
        Self(LineLimit::new(PAGE_LINES))
    }
}

/// At most `most` lines in any 60 seconds. Lines beyond that are dropped until the oldest line of the minute is older
/// than 60 seconds.
#[derive(Debug)]
pub(super) struct LineLimit {
    most: usize,
    state: Mutex<State>,
}

#[derive(Debug, Default)]
struct State {
    written: VecDeque<Instant>,
    dropping: bool,
}

impl LineLimit {
    pub(super) fn new(most: usize) -> Self {
        Self {
            most,
            state: Mutex::default(),
        }
    }

    /// Decides whether a line that comes at `now` is written.
    pub(super) fn admit(&self, now: Instant) -> Admission {
        let mut state = self.state.lock().unwrap_or_else(PoisonError::into_inner);
        while state
            .written
            .front()
            .is_some_and(|&written| now.duration_since(written) >= MINUTE)
        {
            state.written.pop_front();
        }
        if state.written.len() < self.most {
            state.written.push_back(now);
            state.dropping = false;
            Admission::Write
        } else if state.dropping {
            Admission::Drop
        } else {
            state.dropping = true;
            Admission::DropFirst
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn admit_many(limit: &PageLimit, now: Instant, count: usize) -> Vec<Admission> {
        (0..count).map(|_| limit.admit(now)).collect()
    }

    #[test]
    fn should_write_up_to_the_cap_then_drop_the_rest_of_the_minute() {
        let limit = PageLimit::default();
        let start = Instant::now();

        let admissions = admit_many(&limit, start, 130);

        assert!(admissions[..120].iter().all(|&a| a == Admission::Write));
        assert_eq!(admissions[120], Admission::DropFirst);
        assert!(admissions[121..].iter().all(|&a| a == Admission::Drop));
        assert_eq!(
            limit.admit(start + Duration::from_secs(59)),
            Admission::Drop
        );
    }

    #[test]
    fn should_write_again_once_a_minute_has_passed_since_the_oldest_line() {
        let limit = PageLimit::default();
        let start = Instant::now();
        admit_many(&limit, start, 121);

        let later = admit_many(&limit, start + MINUTE, 121);

        assert!(later[..120].iter().all(|&a| a == Admission::Write));
        assert_eq!(later[120], Admission::DropFirst);
    }

    #[test]
    fn should_count_the_minute_from_each_line() {
        let limit = PageLimit::default();
        let start = Instant::now();
        admit_many(&limit, start, 60);
        admit_many(&limit, start + Duration::from_secs(30), 60);

        let at_minute = admit_many(&limit, start + MINUTE, 61);

        assert!(at_minute[..60].iter().all(|&a| a == Admission::Write));
        assert_eq!(at_minute[60], Admission::DropFirst);
    }
}
