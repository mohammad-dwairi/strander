use crate::code::files::CodeError;
use crate::foundation::programs::{Done, words};
use crate::foundation::values::Way;

/// How much of what Git said reaches the person, from its end.
const LONGEST_WORDS: usize = 4_000;

/// What Git says in a failure, and what that means.
type Reason = (&'static [&'static str], fn() -> GitError);

/// What Git says for each failure that a person can do something about. The first that fits counts.
const REASONS: &[Reason] = &[
    (
        &[
            "Please tell me who you are",
            "empty ident name",
            "unable to auto-detect email",
        ],
        || GitError::NoIdentity,
    ),
    (
        &[
            "Authentication failed",
            "Permission denied (",
            "Host key verification failed",
            "could not read Username",
            "could not read Password",
            "unable to read askpass",
            "terminal prompts disabled",
        ],
        || GitError::NotAllowed,
    ),
    (&["(fetch first)", "(non-fast-forward)"], || {
        GitError::Behind
    }),
    (
        &[
            "Need to specify how to reconcile",
            "Not possible to fast-forward",
        ],
        || GitError::Diverged,
    ),
    (
        &[
            "would be overwritten by",
            "cannot pull with rebase",
            "cannot rebase",
        ],
        || GitError::WouldOverwrite,
    ),
    (&["There is no tracking information"], || {
        GitError::NoUpstream
    }),
    (&["no such ref was fetched"], || GitError::NoUpstream),
    (&["a branch named '"], || GitError::BranchTaken),
    (
        &[
            "nothing to commit",
            "no changes added to commit",
            "nothing added to commit",
        ],
        || GitError::Nothing,
    ),
    (
        &[
            "Could not resolve host",
            "unable to access '",
            "Could not read from remote repository",
            "does not appear to be a git repository",
        ],
        || GitError::Unreachable,
    ),
];

/// Why Git did not do what was asked.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum GitError {
    #[error("Git is not installed.")]
    Missing,
    #[error("There is no Git in the folder of the codebase.")]
    NoRepository,
    #[error("The settings of the repository lead Git to another folder.")]
    OtherFolder,
    #[error("A merge or a rebase is not finished.")]
    HalfDone,
    #[error("Git does not know who commits.")]
    NoIdentity,
    #[error("There is nothing to commit in the files.")]
    Nothing,
    #[error("There is no such branch.")]
    NoBranch,
    #[error("There is no such worktree.")]
    NoWorktree,
    #[error("The person did not let Strander read the worktrees.")]
    WorktreesNotAllowed,
    #[error("There is no such commit.")]
    NoCommit,
    #[error("Git takes no such name for a branch.")]
    NoBranchName,
    #[error("There is a branch of that name already.")]
    BranchTaken,
    #[error("Something that is not committed would be lost.")]
    WouldOverwrite,
    #[error("The repository has no remote.")]
    NoRemote,
    #[error("The branch follows none of the remote.")]
    NoUpstream,
    #[error("The remote cannot be reached.")]
    Unreachable,
    #[error("The remote did not let the person in.")]
    NotAllowed,
    #[error("The remote has commits that are not here.")]
    Behind,
    #[error("Both sides have commits of their own.")]
    Diverged,
    /// With the files, and with what Git said. Both are for the person and never for the log.
    #[error("Both sides changed the same lines.")]
    Conflict { files: Vec<Way>, said: String },
    #[error("Git took too long.")]
    TooSlow,
    /// With what Git said, which is for the person and never for the log.
    #[error("Git refused it.")]
    Refused(String),
    #[error(transparent)]
    Code(#[from] CodeError),
    #[error("Git could not be started: {0}")]
    System(String),
}

impl From<Done> for GitError {
    fn from(done: Done) -> Self {
        let said = [&done.output, &done.errors].map(|said| words(said));
        let has = |sign: &&str| said.iter().any(|said| said.contains(*sign));
        let known = REASONS.iter().find(|(signs, _)| signs.iter().any(&has));
        if let Some((_, reason)) = known {
            return reason();
        }
        Self::Refused(said_in(&done))
    }
}

/// The end of what Git said.
pub(super) fn said_in(done: &Done) -> String {
    let said = [&done.output, &done.errors].map(|said| words(said).trim().to_owned());
    let said = said.into_iter().filter(|said| !said.is_empty());
    let said = said.collect::<Vec<_>>().join("\n");
    let start = said.chars().count().saturating_sub(LONGEST_WORDS);
    said.chars().skip(start).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_give_the_end_of_what_git_said_when_the_reason_is_unknown() {
        let done = Done {
            is_well: false,
            is_cut: false,
            output: b"lint\n".to_vec(),
            errors: format!("{}end\n", "x".repeat(LONGEST_WORDS)).into_bytes(),
        };

        let GitError::Refused(said) = done.into() else {
            panic!("the reason is unknown");
        };
        assert_eq!(said.chars().count(), LONGEST_WORDS);
        assert!(said.ends_with("xend"));
    }
}
