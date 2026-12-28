//! The files Strander keeps on the Mac beside the database of the records, each a versioned JSON file. Today they are those
//! in which an older Strander kept the records.
//!
//! A write replaces the file atomically: a crash or a failed write leaves either the old file or the new one. A file
//! from a newer version of Strander, or one that does not parse, is refused and left as it is, so nothing a person wrote is
//! ever lost silently.
//!
//! Every function here blocks on the disk. Call it on a blocking pool, never on the main thread or an async worker.

mod file;
mod name;

pub use file::{read, write, written_at};
pub use name::name_of;

/// Why a file Strander keeps could not be read or written.
#[derive(Debug, thiserror::Error)]
pub enum LocalError {
    #[error("a newer version of Strander wrote the file")]
    NewerVersion,
    #[error("the file does not parse: {0}")]
    Damaged(String),
    #[error("the file could not be read or written: {0}")]
    Io(#[from] std::io::Error),
}

impl LocalError {
    /// The place where the file stops to parse, and never what stands there: it is a person's text.
    pub fn damaged(error: serde_json::Error) -> Self {
        Self::Damaged(format!(
            "{:?} at line {} column {}",
            error.classify(),
            error.line(),
            error.column()
        ))
    }
}
