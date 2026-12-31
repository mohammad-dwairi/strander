//! A folder of this Mac that a person chose to link to a project, whatever they link it as.

use std::path::Path;

use rusqlite::types::{Assign, FromSql, FromSqlResult, ValueRef};
use rusqlite::{ToSql, Transaction, params};
use serde::Serialize;

use crate::foundation::values::{Id, is_of_git};
use crate::records::RecordError;
use crate::records::database::columns::refused;

/// A folder of the person: its whole path, without a link on it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct FolderOnMac(String);

impl FolderOnMac {
    /// The folder at `path`, which a person chose. It cannot be `home` or have it in it, because whoever reaches that
    /// reaches every file of the person. It cannot touch a folder of `own`, whose files would be changed past Strander, and
    /// it cannot be in Git's own.
    ///
    /// # Errors
    ///
    /// Fails when it is no folder, when its path is no text, and when it has more in it than may be linked.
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

    /// Whether Git is kept in it, as in a repository or in a worktree of one.
    pub fn has_git(&self) -> bool {
        self.as_path().join(".git").exists()
    }

    /// Whether it is linked to `project` already, as a codebase or as an ordinary folder.
    pub(super) fn is_linked(
        &self,
        transaction: &Transaction<'_>,
        project: Id,
    ) -> rusqlite::Result<bool> {
        transaction
            .prepare_cached(
                "SELECT 1 FROM codebases WHERE project_id = ?1 AND folder = ?2
                 UNION ALL SELECT 1 FROM linked_folders WHERE project_id = ?1 AND folder = ?2",
            )?
            .exists(params![project, self])
    }

    pub fn as_path(&self) -> &Path {
        Path::new(&self.0)
    }

    fn as_str(&self) -> &str {
        &self.0
    }
}

impl ToSql for FolderOnMac {
    fn to_sql(&self, column: Assign<'_>) -> rusqlite::Result<()> {
        self.as_str().to_sql(column)
    }
}

impl FromSql for FolderOnMac {
    fn column_result(value: ValueRef<'_>) -> FromSqlResult<Self> {
        Self::kept(value.as_str()?).ok_or_else(|| refused("it is no path of a folder"))
    }
}
