use std::sync::atomic::{AtomicUsize, Ordering};
use std::time::Instant;

use log::{Level, Log, Metadata, Record};

use super::limit::{Admission, CORE_LINES, LineLimit};

/// The target of the page's lines in the log.
pub const PAGE: &str = "page";

/// A logger that passes on at most 300 records in any 60 seconds up to `info`, and as many warnings and errors, so
/// that a page that repeats a call without end takes hours to push the history out of the log, not seconds, and a flood
/// of one kind never hides the other. A notice says how many records of a kind were dropped, once a minute at most; the
/// last ones are counted when the next record of the kind comes. The page's own lines pass uncounted, because
/// [`PageLimit`](super::PageLimit) limits them before they come here.
pub struct LimitedLog<L> {
    log: L,
    news: Budget,
    problems: Budget,
}

struct Budget {
    lines: LineLimit,
    notices: LineLimit,
    /// The lines dropped since the last notice.
    dropped: AtomicUsize,
}

impl Budget {
    fn new() -> Self {
        Self {
            lines: LineLimit::new(CORE_LINES),
            notices: LineLimit::new(1),
            dropped: AtomicUsize::new(0),
        }
    }
}

impl<L: Log> LimitedLog<L> {
    /// The limits in front of `log`.
    pub fn new(log: L) -> Self {
        Self {
            log,
            news: Budget::new(),
            problems: Budget::new(),
        }
    }

    fn log_at(&self, record: &Record<'_>, now: Instant) {
        if !self.enabled(record.metadata()) {
            return;
        }
        if record.target() == PAGE {
            return self.log.log(record);
        }
        let (budget, kind) = if record.level() <= Level::Warn {
            (&self.problems, "warnings and errors")
        } else {
            (&self.news, "lines that are no warning")
        };
        if budget.lines.admit(now) == Admission::Write {
            self.log.log(record);
        } else {
            budget.dropped.fetch_add(1, Ordering::Relaxed);
        }
        if budget.dropped.load(Ordering::Relaxed) > 0
            && budget.notices.admit(now) == Admission::Write
        {
            let dropped = budget.dropped.swap(0, Ordering::Relaxed);
            self.log.log(
                &Record::builder()
                    // Never below the level of the record, so that a log of errors alone has the notice too.
                    .level(record.level().min(Level::Warn))
                    .target(module_path!())
                    .args(format_args!(
                        "Strander drops {kind} past {CORE_LINES} in a minute: {dropped} since the last notice"
                    ))
                    .build(),
            );
        }
    }
}

impl<L: Log> Log for LimitedLog<L> {
    fn enabled(&self, metadata: &Metadata<'_>) -> bool {
        self.log.enabled(metadata)
    }

    fn log(&self, record: &Record<'_>) {
        self.log_at(record, Instant::now());
    }

    fn flush(&self) {
        self.log.flush();
    }
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;
    use std::time::Duration;

    use super::*;

    /// Keeps each record as its level and its text.
    struct Kept {
        level: Level,
        lines: Mutex<Vec<(Level, String)>>,
    }

    impl Log for Kept {
        fn enabled(&self, metadata: &Metadata<'_>) -> bool {
            metadata.level() <= self.level
        }

        fn log(&self, record: &Record<'_>) {
            if self.enabled(record.metadata()) {
                let line = (record.level(), record.args().to_string());
                self.lines.lock().unwrap().push(line);
            }
        }

        fn flush(&self) {}
    }

    fn limited(level: Level) -> LimitedLog<Kept> {
        LimitedLog::new(Kept {
            level,
            lines: Mutex::default(),
        })
    }

    impl LimitedLog<Kept> {
        fn write(&self, now: Instant, level: Level, target: &str, text: &str) {
            let mut record = Record::builder();
            record.level(level).target(target);
            self.log_at(&record.args(format_args!("{text}")).build(), now);
        }

        /// How many lines hold `text`, and how many notices there are, since the last count.
        fn count(&self, text: &str) -> (usize, usize) {
            let lines = std::mem::take(&mut *self.log.lines.lock().unwrap());
            let count = |text: &str| lines.iter().filter(|line| line.1.contains(text)).count();
            (count(text), count("Strander drops"))
        }
    }

    #[test]
    fn should_write_300_lines_and_one_notice_of_5000_at_once_and_write_again_after_a_minute() {
        for level in [Level::Error, Level::Warn, Level::Info, Level::Debug] {
            let log = limited(Level::Debug);
            let start = Instant::now();
            let flood = |now| (0..5_000).for_each(|_| log.write(now, level, "core", "flood"));

            flood(start);
            let first = log.count("flood");
            flood(start + Duration::from_secs(59));
            let within = log.count("flood");
            flood(start + Duration::from_secs(60));
            let after = log.count("flood");

            assert_eq!([first, within, after], [(300, 1), (0, 0), (300, 1)]);
        }
    }

    #[test]
    fn should_write_a_warning_during_a_flood_of_lines_and_a_line_during_a_flood_of_errors() {
        for (flood, other) in [(Level::Info, Level::Warn), (Level::Error, Level::Info)] {
            let log = limited(Level::Info);
            let now = Instant::now();
            for _ in 0..5_000 {
                log.write(now, flood, "core", "flood");
            }

            log.write(now, other, "core", "the other kind");

            assert_eq!(log.count("the other kind"), (1, 1), "{other}");
        }
    }

    #[test]
    fn should_say_once_a_minute_that_lines_are_dropped_when_some_pass_in_between() {
        let log = limited(Level::Info);
        let start = Instant::now();
        for line in 0..300 {
            let now = start + Duration::from_millis(line * 200);
            log.write(now, Level::Info, "core", "a line now and then");
        }

        // In the next minute one line of the flood passes every 200 ms, as each line above gets a minute old.
        for line in 0..6_000 {
            let now = start + Duration::from_secs(60) + Duration::from_millis(line * 10);
            log.write(now, Level::Info, "core", "flood");
        }

        assert_eq!(log.count("flood"), (300, 1));
    }

    #[test]
    fn should_neither_count_nor_drop_the_lines_of_the_page() {
        let log = limited(Level::Info);
        let now = Instant::now();
        for _ in 0..400 {
            log.write(now, Level::Error, PAGE, "from the page");
        }

        log.write(now, Level::Error, "core", "from the core");

        let lines = log.log.lines.lock().unwrap();
        assert_eq!(lines.len(), 401);
        assert_eq!(lines[400], (Level::Error, "from the core".into()));
    }

    #[test]
    fn should_leave_a_notice_in_a_log_of_errors_alone_and_count_no_line_it_does_not_write() {
        let log = limited(Level::Error);
        let now = Instant::now();
        for level in [Level::Warn, Level::Error] {
            for _ in 0..301 {
                log.write(now, level, "core", "flood");
            }
        }

        assert_eq!(log.count("flood"), (300, 1));
    }

    #[test]
    fn should_account_for_every_line_dropped_in_a_flood_soon_after_a_notice() {
        let log = limited(Level::Info);
        let start = Instant::now();
        let write = |second, lines| {
            for _ in 0..lines {
                log.write(
                    start + Duration::from_secs(second),
                    Level::Info,
                    "core",
                    "flood",
                );
            }
        };

        write(0, 300);
        write(50, 1);
        write(61, 5_000);
        write(130, 1);

        let lines = log.log.lines.lock().unwrap();
        let notices: Vec<_> = lines
            .iter()
            .filter(|line| line.1.contains("Strander drops"))
            .map(|line| line.1.as_str())
            .collect();
        assert_eq!(
            notices,
            [
                "Strander drops lines that are no warning past 300 in a minute: 1 since the last notice",
                "Strander drops lines that are no warning past 300 in a minute: 4700 since the last notice",
            ]
        );
    }
}
