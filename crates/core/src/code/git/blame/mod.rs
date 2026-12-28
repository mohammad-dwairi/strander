//! Who changed each line of a file last.

mod lines;

use super::Repository;
use super::failure::GitError;
use super::program::{Git, LONGEST_LIST};
use crate::code::files::CodeError;
use crate::foundation::values::{CommitId, Way};
pub use lines::{Blame, BlamedCommit, BlamedLines};

impl Repository {
    /// Which commit wrote each line of the file at `way`, as the commit `id` has it. Lines are followed to the names that the file
    /// had before.
    ///
    /// # Errors
    ///
    /// Fails when the file is not in the commit, and when there is too much to say of it.
    pub async fn blame(&self, id: &CommitId, way: &Way) -> Result<Blame, GitError> {
        let git = Git::reading(&self.0).await?.limit(LONGEST_LIST);
        let args = [
            "blame",
            "--incremental",
            // Else the settings of a repository could have it start a program for each state of the file.
            "--no-textconv",
            "--encoding=UTF-8",
            id.as_str(),
            "--",
            way.as_str(),
        ];
        let done = git.run(&args).await?;
        if done.is_cut {
            return Err(CodeError::TooLarge.into());
        }
        Ok(Blame::parse(&done.well()?.output))
    }
}
