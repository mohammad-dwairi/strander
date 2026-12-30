use crate::code::files::CodeError;
use crate::code::git::GitError;
use crate::foundation::programs::{Done, words};

/// How much of what `gh` said reaches the person, from its end.
const LONGEST_WORDS: usize = 2_000;

/// What GitHub or `gh` says in a failure, and what that means.
type Reason = (&'static [&'static str], fn() -> GitHubError);

/// What is said for each failure that a person can do something about. The first that fits counts.
const REASONS: &[Reason] = &[
    (&["gh auth login", "HTTP 401", "Bad credentials"], || {
        GitHubError::NotSignedIn
    }),
    (&["SAML enforcement", "SAML SSO"], || {
        GitHubError::SingleSignOn
    }),
    (&["rate limit", "RATE_LIMITED", "HTTP 429"], || {
        GitHubError::TooOften
    }),
    (
        &[
            "INSUFFICIENT_SCOPES",
            "required scopes",
            "gh auth refresh",
            "Resource not accessible by",
        ],
        || GitHubError::NoScope,
    ),
    (&["Could not resolve to a PullRequest"], || {
        GitHubError::NoPullRequest
    }),
    (&["NOT_FOUND", "HTTP 404", "HTTP 403", "FORBIDDEN"], || {
        GitHubError::NotShown
    }),
    (
        &[
            "error connecting to",
            "dial tcp",
            "no such host",
            "network is unreachable",
            "connection refused",
            "connection reset",
            "i/o timeout",
            "TLS handshake timeout",
            "HTTP 502",
            "HTTP 503",
            "HTTP 504",
        ],
        || GitHubError::Unreachable,
    ),
];

pub(super) fn unknown() -> GitHubError {
    GitHubError::Refused(String::new())
}

/// Why something could not be read of GitHub.
#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum GitHubError {
    #[error("gh is not installed.")]
    NoGh,
    #[error("gh is not signed in.")]
    NotSignedIn,
    #[error("The key of gh does not allow this.")]
    NoScope,
    #[error("The organization asks for its single sign-on.")]
    SingleSignOn,
    #[error("GitHub does not show the repository.")]
    NotShown,
    #[error("There is no such pull request.")]
    NoPullRequest,
    #[error("This is no image that is shown here.")]
    NoImage,
    #[error("GitHub cannot be reached.")]
    Unreachable,
    #[error("GitHub answers no more questions for now.")]
    TooOften,
    #[error("The person did not turn this on for the repository.")]
    NotAllowed,
    #[error("gh took too long.")]
    TooSlow,
    /// What `gh` said.
    #[error("GitHub or gh refused.")]
    Refused(String),
    #[error(transparent)]
    Git(#[from] GitError),
    #[error(transparent)]
    Code(#[from] CodeError),
    #[error("gh could not be run: {0}")]
    System(String),
}

pub(super) fn known(kind: &str, message: &str) -> Option<GitHubError> {
    let has = |sign: &&str| kind.contains(*sign) || message.contains(*sign);
    let known = REASONS.iter().find(|(signs, _)| signs.iter().any(&has));
    known.map(|(_, reason)| reason())
}

impl From<Done> for GitHubError {
    fn from(done: Done) -> Self {
        // GitHub's own answer is what `gh` repeats in its last words, and has more in it that others wrote.
        let said = words(&done.errors);
        known("", &said).unwrap_or_else(|| {
            let said = said.trim();
            let start = said.chars().count().saturating_sub(LONGEST_WORDS);
            Self::Refused(said.chars().skip(start).collect())
        })
    }
}
