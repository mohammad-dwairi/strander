//! The codebases of each project: which folders of this Mac are linked to it, and what Strander may read of each.

mod operations;
mod store;

use std::path::Path;

use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::foundation::values::{GitHubRepository, Id, is_of_git};
use crate::records::RecordError;
pub(in crate::records) use store::{check, find, ids_of, remove};

/// The most codebases a project has.
pub const MOST_CODEBASES: usize = 50;

/// A folder with code on this Mac that a person linked to a project. What is in it is not Strander's: `code` reads and writes
/// the files, and nothing of them is kept here.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Codebase {
    #[ts(type = "string")]
    pub id: Id,
    #[ts(type = "string")]
    pub folder: CodebaseFolder,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub created_at: OffsetDateTime,
    /// Whether the person lets Strander read the worktrees of its repository, which can be outside of the folder.
    pub reads_worktrees: bool,
    /// The repository whose pull requests the person lets Strander read on GitHub, or nothing while they did not.
    #[ts(type = "string | null")]
    pub pull_requests_of: Option<GitHubRepository>,
}

/// The folder of a codebase: its whole path, without a link on it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CodebaseFolder(String);

impl CodebaseFolder {
    /// The folder at `path`, which a person chose. It cannot be `home` or have it in it, because whoever reaches that
    /// reaches every file of the person. It cannot touch a folder of `own`, whose files would be changed past Strander, and
    /// it cannot be in Git's own.
    ///
    /// # Errors
    ///
    /// Fails when it is no folder, when its path is no text, and when it has more in it than a codebase.
    pub fn choose(path: &Path, home: &Path, own: &[&Path]) -> Result<Self, RecordError> {
        let no_folder = || RecordError::NoCodebase;
        let path = path.canonicalize().map_err(|_| no_folder())?;
        if !path.is_dir() {
            return Err(no_folder());
        }
        // What does not exist yet has no other path.
        let real = |path: &Path| path.canonicalize().unwrap_or_else(|_| path.to_owned());
        let has_home = real(home).starts_with(&path);
        let touches_own = (own.iter().map(|own| real(own)))
            .any(|own| own.starts_with(&path) || path.starts_with(&own));
        let is_in_git = (path.iter()).any(|part| part.to_str().is_some_and(is_of_git));
        if has_home || touches_own || is_in_git {
            return Err(RecordError::CodebaseTooWide);
        }
        let path = path.to_str().ok_or_else(no_folder)?;
        Ok(Self(path.to_owned()))
    }

    /// The folder that was kept as `path`.
    fn kept(path: &str) -> Option<Self> {
        Path::new(path).is_absolute().then(|| Self(path.to_owned()))
    }

    pub fn as_path(&self) -> &Path {
        Path::new(&self.0)
    }

    fn as_str(&self) -> &str {
        &self.0
    }
}
