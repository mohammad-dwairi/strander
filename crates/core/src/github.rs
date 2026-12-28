//! The pull requests of a codebase whose repository is on GitHub.
//!
//! The person's own `gh`, GitHub's command-line tool, asks for them, so their key stays with it: Strander never asks for the
//! key and never sees it. It is asked about the one repository that the person turned this on for, and nothing but
//! `github.com` is reached. All of it only reads, but [`send`], which sends a review that the person wrote, and
//! [`create`], which creates a pull request that they wrote.
//!
//! What GitHub answers was written by anybody. It is read into the types here, and what does not fit is refused.

mod create;
mod place;
mod pull;
mod review;
mod run;

use std::collections::{BTreeMap, BTreeSet, HashSet};
use std::path::PathBuf;

use serde::Deserialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};

use crate::code::{CodeError, LARGEST_FILE, Way, plain_text};
use crate::git::{CommitId, FileStates, GitError};
use crate::programs::{Done, words};
pub use create::{CreateError, NewPullRequest, PullRequestStart, create, start};
pub use place::{GitHubPlace, GitHubRepository, allowed, place, place_of};
pub use pull::{
    Check, CheckState, CommitOfPullRequest, FileOfPullRequest, Hunk, PullRequest, PullRequestFiles,
    PullRequestRead, PullRequestState, PullRequests, Remark, RemarkKind, Reply, ReviewDecision,
};
pub use review::{SendError, Verdict, send};
use run::Program;

const LIST: &str = concat!(
    include_str!("github/list.graphql"),
    include_str!("github/row.graphql")
);
/// What is asked of a pull request that is a row, whatever asks for it.
const ROW: &str = include_str!("github/row.graphql");
const READ: &str = include_str!("github/read.graphql");
const FILE: &str = include_str!("github/file.graphql");

/// How many files GitHub gives at once.
const FILES_AT_ONCE: usize = 100;
/// The most files of a pull request that are listed.
const MOST_FILES: usize = 1_000;
/// How much of what `gh` said reaches the person, from its end.
const LONGEST_WORDS: usize = 2_000;

/// What is asked of each file. What was changed in it would be most of the answer, so of that there is only where: the numbers
/// of each head of a hunk, such as `@@ -17,7 +17 @@`, in which a count of one is left out.
const FILES: &str = r#"[.[] | {filename, status, previous_filename, additions, deletions, hunks: [
  (.patch // "") | split("\n")[] | select(startswith("@@ "))
  | capture("^@@ -(?<a>[0-9]+)(,(?<b>[0-9]+))? [+](?<c>[0-9]+)(,(?<d>[0-9]+))? @@")
  | [.a, .b // "1", .c, .d // "1"] | map(tonumber)]}]"#;

/// What reaches GitHub for the person.
#[derive(Debug, Clone, Default)]
pub struct GitHub {
    /// The program to use in the place of the person's `gh`.
    program: Option<PathBuf>,
}

/// What GitHub answers to a query. It can give a part of it, and say why the rest is not there.
#[derive(Deserialize)]
struct Answer<T> {
    data: Option<T>,
    #[serde(default)]
    errors: Vec<Refusal>,
}

#[derive(Deserialize)]
struct Refusal {
    #[serde(default, rename = "type")]
    kind: String,
    #[serde(default)]
    message: String,
}

/// What a query about the repository gives, or nothing when GitHub does not show it to the person.
#[derive(Deserialize)]
struct OfRepository<T> {
    repository: Option<T>,
}

impl GitHub {
    /// With `program` in the place of the `gh` of this Mac.
    pub fn with(program: PathBuf) -> Self {
        Self {
            program: Some(program),
        }
    }

    /// The open pull requests of a repository, and which of them wait for the person or are theirs.
    ///
    /// # Errors
    ///
    /// Fails when `gh` is not there or not signed in, and when GitHub cannot be reached or does not show the repository.
    pub async fn pull_requests(
        &self,
        repository: &GitHubRepository,
    ) -> Result<PullRequests, GitHubError> {
        let of = |which: &str| format!("repo:{repository} is:pr is:open {which}:@me");
        let variables = json!({
            "owner": repository.owner(),
            "name": repository.name(),
            "waiting": of("review-requested"),
            "own": of("author"),
        });
        let list: pull::List = self.query(LIST, variables).await?;
        list.read().ok_or(GitHubError::NotShown)
    }

    /// What these pull requests come to, open or not. One that is not there is left out.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_requests`] does.
    pub async fn pull_requests_by_number(
        &self,
        repository: &GitHubRepository,
        numbers: &[u32],
    ) -> Result<Vec<PullRequest>, GitHubError> {
        if numbers.is_empty() {
            return Ok(vec![]);
        }
        // Each gets a name of its own in one question, and nothing but numbers of Rust goes into its text.
        let each: String = (numbers.iter().collect::<BTreeSet<_>>().iter())
            .map(|number| format!("    n{number}: pullRequest(number: {number}) {{ ...Row }}\n"))
            .collect();
        let query = format!(
            "query ($owner: String!, $name: String!) {{\n  repository(owner: $owner, name: $name) {{\n{each}  }}\n}}\n{ROW}"
        );
        let variables = json!({ "owner": repository.owner(), "name": repository.name() });
        let found: OfRepository<BTreeMap<String, Option<pull::Row>>> =
            self.query(&query, variables).await?;
        let found = found.repository.ok_or(GitHubError::NotShown)?;
        Ok(found.into_values().flatten().map(pull::Row::read).collect())
    }

    /// A pull request with its checks, its commits and what was said about it.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_requests`] does, and when there is no such pull request.
    pub async fn pull_request(
        &self,
        repository: &GitHubRepository,
        number: u32,
    ) -> Result<PullRequestRead, GitHubError> {
        let variables = json!({
            "owner": repository.owner(),
            "name": repository.name(),
            "number": number,
        });
        let found: OfRepository<pull::OnePullRequest> = self.query(READ, variables).await?;
        let found = found.repository.ok_or(GitHubError::NotShown)?.pull_request;
        Ok(found.ok_or(GitHubError::NoPullRequest)?.read())
    }

    /// The files that a pull request changes between the last commit of the branch that it goes into, `base`, and its own,
    /// `head`.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_request`] does.
    pub async fn files(
        &self,
        repository: &GitHubRepository,
        number: u32,
        base: &CommitId,
        head: &CommitId,
    ) -> Result<PullRequestFiles, GitHubError> {
        // What the branch got since is not of this pull request, so it is compared with where the two parted. The files are on
        // the first page of this answer alone.
        let (base, head) = (base.as_str(), head.as_str());
        let compared = format!("repos/{repository}/compare/{base}...{head}?per_page=1&page=2");
        let parted: String = self
            .get(&compared, "{sha: .merge_base_commit.sha}")
            .await
            .map(|pull::Parted { sha }| sha)?;
        let mut files = Vec::new();
        let mut is_cut = false;
        for page in 1.. {
            let path = format!(
                "repos/{repository}/pulls/{number}/files?per_page={FILES_AT_ONCE}&page={page}"
            );
            let some: Vec<pull::File> = self.get(&path, FILES).await?;
            let is_last = some.len() < FILES_AT_ONCE;
            files.extend(some.into_iter().filter_map(pull::File::read));
            is_cut = !is_last && files.len() >= MOST_FILES;
            if is_last || is_cut {
                break;
            }
        }
        Ok(PullRequestFiles {
            base: CommitId::parse(&parted).ok_or_else(unknown)?,
            files,
            is_cut,
        })
    }

    /// What a pull request changed in one file, as Git writes it, from the head of the first hunk on. GitHub leaves it out when the
    /// file is no text or when it is long, and there is none for a file that is not changed.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_requests`] does.
    pub async fn patch(
        &self,
        repository: &GitHubRepository,
        number: u32,
        path: &Way,
    ) -> Result<Option<String>, GitHubError> {
        // As a text of JSON it is one of the filter too, where nothing in it can act.
        let name = json!(path.as_str());
        let filter =
            format!("{{count: length, patch: (map(select(.filename == {name})) | .[0].patch)}}");
        for page in 1..=MOST_FILES / FILES_AT_ONCE {
            let path = format!(
                "repos/{repository}/pulls/{number}/files?per_page={FILES_AT_ONCE}&page={page}"
            );
            let OnePatch { count, patch } = self.get(&path, &filter).await?;
            if patch.is_some() || count < FILES_AT_ONCE {
                return Ok(patch);
            }
        }
        Ok(None)
    }

    /// The text of a file at two commits, where it can have two names.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_requests`] does, and when a text is too large or no text.
    pub async fn file(
        &self,
        repository: &GitHubRepository,
        (base, before): (&CommitId, &Way),
        (head, after): (&CommitId, &Way),
    ) -> Result<FileStates, GitHubError> {
        let variables = json!({
            "owner": repository.owner(),
            "name": repository.name(),
            "before": format!("{}:{}", base.as_str(), before.as_str()),
            "after": format!("{}:{}", head.as_str(), after.as_str()),
        });
        let found: OfRepository<BothStates> = self.query(FILE, variables).await?;
        let both = found.repository.ok_or(GitHubError::NotShown)?;
        Ok(FileStates {
            before: text_of(both.before)?,
            after: text_of(both.after)?,
        })
    }

    /// What GitHub answers to a query of its GraphQL.
    async fn query<T: DeserializeOwned>(
        &self,
        query: &str,
        variables: Value,
    ) -> Result<T, GitHubError> {
        let input = json!({ "query": query, "variables": variables });
        let done = self
            .program()?
            .run(
                &["--method", "POST", "--input", "-", "graphql"],
                Some(input.to_string().into_bytes()),
            )
            .await?;
        if done.is_cut {
            return Err(unknown());
        }
        // A part of an answer is an answer: a key may not see the checks, and all else is there.
        match serde_json::from_slice::<Answer<Value>>(&done.output) {
            Ok(answer) => {
                let refused = |answer: &[Refusal]| {
                    (answer.iter()).find_map(|refusal| known(&refusal.kind, &refusal.message))
                };
                let has_repository =
                    (answer.data.as_ref()).is_some_and(|data| !data["repository"].is_null());
                match (answer.data, refused(&answer.errors)) {
                    (_, Some(reason)) if !has_repository => Err(reason),
                    (Some(data), reason) => {
                        serde_json::from_value(data).map_err(|_| reason.unwrap_or_else(unknown))
                    }
                    (None, _) => Err(done.into()),
                }
            }
            Err(_) if done.is_well => Err(unknown()),
            Err(_) => Err(done.into()),
        }
    }

    /// What GitHub answers to an address of its REST, as `filter` picks it.
    async fn get<T: DeserializeOwned>(&self, path: &str, filter: &str) -> Result<T, GitHubError> {
        let args = ["--method", "GET", "--jq", filter, path];
        let done = self.program()?.run(&args, None).await?;
        if !done.is_well {
            return Err(done.into());
        }
        serde_json::from_slice(&done.output).map_err(|_| unknown())
    }

    /// Sends `what` to an address of GitHub's REST.
    async fn post(&self, path: &str, what: &Value) -> Result<Done, GitHubError> {
        let args = ["--method", "POST", "--input", "-", path];
        let input = what.to_string().into_bytes();
        self.program()?.run(&args, Some(input)).await
    }

    fn program(&self) -> Result<Program, GitHubError> {
        match &self.program {
            Some(program) => Ok(Program::at(program.clone())),
            None => Program::usual().ok_or(GitHubError::NoGh),
        }
    }
}

#[derive(Deserialize)]
struct OnePatch {
    count: usize,
    patch: Option<String>,
}

#[derive(Deserialize)]
struct BothStates {
    before: Option<File>,
    after: Option<File>,
}

/// A file at a commit. What is there and no file, such as another repository, has none of it.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", default)]
#[derive(Default)]
struct File {
    text: Option<String>,
    byte_size: Option<u64>,
    is_truncated: bool,
}

fn text_of(file: Option<File>) -> Result<Option<String>, GitHubError> {
    let Some(File {
        text,
        byte_size: Some(size),
        is_truncated,
    }) = file
    else {
        return Ok(None);
    };
    if size > LARGEST_FILE || is_truncated {
        return Err(CodeError::TooLarge.into());
    }
    let text = text.ok_or(CodeError::NoText)?;
    Ok(Some(plain_text(text.into_bytes())?))
}

fn unknown() -> GitHubError {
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

fn known(kind: &str, message: &str) -> Option<GitHubError> {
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

/// The first of each number, in their order.
fn without_repeats(all: Vec<PullRequest>, seen: &mut HashSet<u32>) -> Vec<PullRequest> {
    (all.into_iter())
        .filter(|one| seen.insert(one.number))
        .collect()
}
