//! What one changes: its files, and the text of each before and after.

mod answer;

use serde::{Deserialize, Serialize};
use serde_json::json;
use ts_rs::TS;

use crate::code::files::{CodeError, LARGEST_FILE, plain_text};
use crate::code::git::{ChangeKind, FileStates};
use crate::code::github::GitHub;
use crate::code::github::asking::OfRepository;
use crate::code::github::failure::{GitHubError, unknown};
use crate::foundation::values::{CommitId, GitHubRepository, Way};
pub(in crate::code::github) use answer::ChangedFile;
use answer::Parted;

const FILE: &str = include_str!("file.graphql");

/// How many files GitHub gives at once.
const FILES_AT_ONCE: usize = 100;

/// The most files of a pull request that are listed.
const MOST_FILES: usize = 1_000;

/// What is asked of each file. What was changed in it would be most of the answer, so of that there is only where: the numbers
/// of each head of a hunk, such as `@@ -17,7 +17 @@`, in which a count of one is left out.
pub(in crate::code::github) const FILES: &str = r#"[.[] | {filename, status, previous_filename, additions, deletions, hunks: [
  (.patch // "") | split("\n")[] | select(startswith("@@ "))
  | capture("^@@ -(?<a>[0-9]+)(,(?<b>[0-9]+))? [+](?<c>[0-9]+)(,(?<d>[0-9]+))? @@")
  | [.a, .b // "1", .c, .d // "1"] | map(tonumber)]}]"#;

impl GitHub {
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
            .map(|Parted { sha }| sha)?;
        let mut files = Vec::new();
        let mut is_cut = false;
        for page in 1.. {
            let path = format!(
                "repos/{repository}/pulls/{number}/files?per_page={FILES_AT_ONCE}&page={page}"
            );
            let some: Vec<ChangedFile> = self.get(&path, FILES).await?;
            let is_last = some.len() < FILES_AT_ONCE;
            files.extend(some.into_iter().filter_map(ChangedFile::read));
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

/// The files that a pull request changes.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequestFiles {
    /// The commit that they are compared with: where the branch left the one that it goes into.
    #[ts(type = "string")]
    pub base: CommitId,
    pub files: Vec<FileOfPullRequest>,
    /// Whether there are more than are listed.
    pub is_cut: bool,
}

#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FileOfPullRequest {
    #[ts(type = "string")]
    pub path: Way,
    /// The name that it had before, when it has another one.
    #[ts(type = "string | null")]
    pub path_before: Option<Way>,
    pub kind: ChangeKind,
    pub additions: u32,
    pub deletions: u32,
    /// Where GitHub takes a comment. It has none for a file that is too large for it, or no text.
    pub hunks: Vec<Hunk>,
}

/// A change with a few lines around it: from which line on, and how many, before it and after it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Hunk {
    pub before: u32,
    pub before_count: u32,
    pub after: u32,
    pub after_count: u32,
}
