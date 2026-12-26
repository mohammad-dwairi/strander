//! The log: what each line holds, how secrets are masked before a line is written, and how many lines the page and the
//! core may write.
//!
//! The app hands [`line`] to its logger as the format of every record, so no line reaches the file unmasked.

mod limit;
mod limited;
mod line;
mod mask;
mod secrets;

pub use limit::{Admission, PageLimit};
pub use limited::{LimitedLog, PAGE};
pub use line::line;
pub use mask::Masker;
pub use secrets::Secrets;

use log::LevelFilter;

use crate::config::LogLevel;

impl From<LogLevel> for LevelFilter {
    fn from(level: LogLevel) -> Self {
        match level {
            LogLevel::Error => Self::Error,
            LogLevel::Warn => Self::Warn,
            LogLevel::Info => Self::Info,
            LogLevel::Debug => Self::Debug,
        }
    }
}
