use serde::de::Error as _;
use serde::{Deserialize, Deserializer};

use crate::code::git::GitError;
use crate::code::git::Repository;
use crate::code::git::program::Git;
use crate::code::git::state::ChangeKind;
use crate::foundation::programs::Done;
use crate::foundation::values::{Text, Way};

/// Git reads which files are meant from its input, where there can be any number of them.
const FROM_INPUT: &str = "--pathspec-from-file=-";
const WITH_NULLS: &str = "--pathspec-file-nul";

/// What a commit says: at least one letter.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Message(Text<20_000>);

impl<'de> Deserialize<'de> for Message {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = Text::deserialize(deserializer)?;
        if text.as_str().is_empty() {
            return Err(D::Error::custom("a commit has no message"));
        }
        Ok(Self(text))
    }
}

impl Repository {
    /// Commits the files at `ways` as they are on the disk, and nothing else. What else is staged stays so.
    ///
    /// # Errors
    ///
    /// Fails when Git or a hook of the repository refuses it. Nothing is committed then.
    pub async fn commit(&self, message: &Message, ways: &[Way]) -> Result<(), GitError> {
        let state = self.state_to_change().await?;
        // Without a name of a file, Git would take what is staged.
        if ways.is_empty() {
            return Err(GitError::Nothing);
        }
        let new: Vec<_> = (ways.iter())
            .filter(|way| state.kind_of(way) == Some(ChangeKind::Untracked))
            .collect();
        let git = Git::acting(&self.0).await?;
        if !new.is_empty() {
            // Git commits only what it knows by name.
            let add = ["add", "--intent-to-add", FROM_INPUT, WITH_NULLS];
            git.clone().input(paths(&new)).run(&add).await?.well()?;
        }
        let message = format!("--message={}", message.0.as_str());
        let commit = ["commit", "--only", &message, FROM_INPUT, WITH_NULLS];
        let all: Vec<_> = ways.iter().collect();
        let done = git.clone().input(paths(&all)).run(&commit).await;
        let failed = match done.and_then(Done::well) {
            Ok(_) => return Ok(()),
            Err(error) => error,
        };
        if !new.is_empty() && state.head.is_some() {
            // They were not known before, and are not now.
            let reset = ["reset", "--quiet", FROM_INPUT, WITH_NULLS];
            git.input(paths(&new)).run(&reset).await?;
        }
        Err(failed)
    }

    /// Puts the files at `ways` back as the last commit has them, and leaves every other one. One that the last commit has not
    /// stays on the disk, and Git forgets it.
    ///
    /// # Errors
    ///
    /// Fails when none of the files was changed, and when Git refuses it.
    pub async fn roll_back(&self, ways: &[Way]) -> Result<(), GitError> {
        let state = self.state_to_change().await?;
        // Only what is a changed file by now: the way of a folder would take everything in it.
        let of_kind = |kinds: &[ChangeKind]| -> Vec<&Way> {
            let is_so = |way: &&Way| state.kind_of(way).is_some_and(|kind| kinds.contains(&kind));
            ways.iter().filter(is_so).collect()
        };
        let added = of_kind(&[ChangeKind::Added]);
        let committed = of_kind(&[ChangeKind::Modified, ChangeKind::Removed]);
        if added.is_empty() && committed.is_empty() {
            return Err(GitError::Nothing);
        }
        let git = Git::acting(&self.0).await?;
        if !added.is_empty() {
            let reset = ["reset", "--quiet", FROM_INPUT, WITH_NULLS];
            git.clone().input(paths(&added)).run(&reset).await?.well()?;
        }
        if !committed.is_empty() {
            let restore = [
                "restore",
                "--source=HEAD",
                "--staged",
                "--worktree",
                FROM_INPUT,
                WITH_NULLS,
            ];
            git.input(paths(&committed)).run(&restore).await?.well()?;
        }
        Ok(())
    }
}

fn paths(ways: &[&Way]) -> Vec<u8> {
    let names = ways.iter().map(|way| format!("{}\0", way.as_str()));
    names.collect::<String>().into_bytes()
}
