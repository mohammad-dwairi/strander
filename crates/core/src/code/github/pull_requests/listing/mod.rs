//! The list of them, and those with certain numbers.

mod answer;

use std::collections::{BTreeMap, BTreeSet, HashSet};

use serde::{Deserialize, Serialize};
use serde_json::json;
use time::OffsetDateTime;
use ts_rs::TS;

use super::{CheckState, Label, ReviewDecision};
use crate::code::github::GitHub;
use crate::code::github::GitHubError;
use crate::code::github::asking::OfRepository;
use crate::foundation::values::GitHubRepository;
use answer::{List, Row};

const LIST: &str = concat!(include_str!("list.graphql"), include_str!("row.graphql"));

/// What is asked of a pull request that is a row, whatever asks for it.
const ROW: &str = include_str!("row.graphql");

impl GitHub {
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
        let list: List = self.query(LIST, variables).await?;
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
        let found: OfRepository<BTreeMap<String, Option<Row>>> =
            self.query(&query, variables).await?;
        let found = found.repository.ok_or(GitHubError::NotShown)?;
        Ok(found.into_values().flatten().map(Row::read).collect())
    }
}

/// The first of each number, in their order.
fn without_repeats(all: Vec<PullRequest>, seen: &mut HashSet<u32>) -> Vec<PullRequest> {
    (all.into_iter())
        .filter(|one| seen.insert(one.number))
        .collect()
}

/// The open pull requests of a repository, each in one place, and those that were changed last first.
#[derive(Debug, Default, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequests {
    /// The name of the person on GitHub.
    pub viewer: String,
    /// Those that wait for the person's review.
    pub waiting: Vec<PullRequest>,
    /// Those that the person made.
    pub own: Vec<PullRequest>,
    pub others: Vec<PullRequest>,
    /// Whether there are more than are listed.
    pub is_cut: bool,
}

/// A pull request as a list shows it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PullRequest {
    pub number: u32,
    pub title: String,
    pub author: String,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub updated_at: OffsetDateTime,
    pub state: PullRequestState,
    pub is_draft: bool,
    /// The branch that it comes from, with its owner when that is in another repository.
    pub from: String,
    /// The branch that it goes into.
    pub into: String,
    pub labels: Vec<Label>,
    /// Who approved it, and did not take that back since.
    pub approved_by: Vec<String>,
    /// Whether it cannot be merged because of what the other branch got since. GitHub can need a moment to know.
    pub has_conflicts: bool,
    pub decision: Option<ReviewDecision>,
    /// What all of its checks come to, or nothing when it has none.
    pub checks: Option<CheckState>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[serde(rename_all(serialize = "lowercase", deserialize = "UPPERCASE"))]
#[ts(export, rename_all = "lowercase")]
pub enum PullRequestState {
    Open,
    Merged,
    Closed,
}
