//! The text of a file before and after a change, in a commit and on the disk.

use serde::Serialize;
use ts_rs::TS;

use super::Repository;
use super::failure::GitError;
use super::program::Git;
use crate::code::files::{Code, CodeError, LARGEST_FILE, plain_text};
use crate::foundation::values::{CommitId, Way};

impl Repository {
    /// The text of the file at `way` in the last commit, or nothing when it is not in it.
    ///
    /// # Errors
    ///
    /// Fails when it is too large or no text.
    pub async fn committed(&self, way: &Way) -> Result<Option<String>, GitError> {
        text_at(&Git::reading(&self.0).await?, "HEAD", way).await
    }

    /// The text of the file at `way` before a commit and after it.
    ///
    /// # Errors
    ///
    /// Fails when one of them is too large or no text.
    pub async fn file_of_commit(&self, id: &CommitId, way: &Way) -> Result<FileStates, GitError> {
        let git = Git::reading(&self.0).await?;
        Ok(FileStates {
            before: text_at(&git, &format!("{}^1", id.as_str()), way).await?,
            after: text_at(&git, id.as_str(), way).await?,
        })
    }

    /// The text of the file at `way` in the last commit, and as it is on the disk by now.
    ///
    /// # Errors
    ///
    /// Fails when one of them is too large or no text.
    pub async fn file_now(&self, way: &Way) -> Result<FileStates, GitError> {
        let after = match Code::new(&self.0).read(way.clone(), None).await {
            Ok(file) => file.map(|file| file.text),
            Err(CodeError::NotFound) => None,
            Err(error) => return Err(error.into()),
        };
        Ok(FileStates {
            before: self.committed(way).await?,
            after,
        })
    }
}

/// The text of the file at `way` as `commit` has it, or nothing when it is not in it.
async fn text_at(git: &Git, commit: &str, way: &Way) -> Result<Option<String>, GitError> {
    let limit = usize::try_from(LARGEST_FILE).unwrap_or(usize::MAX);
    let object = format!("{commit}:{}", way.as_str());
    let git = git.clone().limit(limit);
    let done = git.run(&["cat-file", "blob", &object]).await?;
    if done.is_cut {
        return Err(CodeError::TooLarge.into());
    }
    if !done.is_well {
        return Ok(None);
    }
    Ok(Some(plain_text(done.output)?))
}

/// The text of a file before something changed it and after that. There is none where the file was not there.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct FileStates {
    pub before: Option<String>,
    pub after: Option<String>,
}
