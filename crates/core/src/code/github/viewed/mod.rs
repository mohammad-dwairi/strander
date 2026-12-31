//! Which files of a pull request the person is done with, as GitHub keeps it for them. Nobody else sees these marks.

use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use ts_rs::TS;

use super::GitHub;
use super::asking::OfRepository;
use super::failure::GitHubError;
use crate::foundation::values::{GitHubRepository, Way};

const READ: &str = include_str!("read.graphql");
const FIND: &str = include_str!("find.graphql");
const MARK: &str = include_str!("mark.graphql");
const UNMARK: &str = include_str!("unmark.graphql");

/// How many pages of 100 files are read, which are all that are listed.
const MOST_PAGES: usize = 10;

/// A file that the person marked as viewed.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ViewedFile {
    #[ts(type = "string")]
    pub path: Way,
    /// Whether it was changed since, which takes the mark away.
    pub is_changed: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Of<T> {
    pull_request: Option<T>,
}

#[derive(Deserialize)]
struct Marks {
    /// Nothing while GitHub still compares them.
    files: Option<Files>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Files {
    page_info: PageInfo,
    nodes: Vec<Option<File>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PageInfo {
    has_next_page: bool,
    end_cursor: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct File {
    path: String,
    viewer_viewed_state: String,
}

#[derive(Deserialize)]
struct Found {
    id: String,
}

/// The answer to a mark. One that GitHub did not take has nothing in it.
#[derive(Deserialize)]
struct Marked {
    #[serde(rename = "done")]
    _done: Of<Found>,
}

impl File {
    fn read(self) -> Option<ViewedFile> {
        let is_changed = match &*self.viewer_viewed_state {
            "VIEWED" => false,
            "DISMISSED" => true,
            _ => return None,
        };
        let path = Way::parse(&self.path).ok()?;
        Some(ViewedFile { path, is_changed })
    }
}

impl GitHub {
    /// The files of a pull request that the person marked as viewed, here or on github.com.
    ///
    /// # Errors
    ///
    /// Fails as [`GitHub::pull_request`] does.
    pub async fn viewed_files(
        &self,
        repository: &GitHubRepository,
        number: u32,
    ) -> Result<Vec<ViewedFile>, GitHubError> {
        let mut viewed = Vec::new();
        let mut after = None;
        for _ in 0..MOST_PAGES {
            let mut variables = about(repository, number);
            variables["after"] = json!(after);
            let marks: Marks = self.of_pull_request(READ, variables).await?;
            let Some(Files { page_info, nodes }) = marks.files else {
                break;
            };
            viewed.extend(nodes.into_iter().flatten().filter_map(File::read));
            after = page_info.end_cursor;
            if !page_info.has_next_page || after.is_none() {
                break;
            }
        }
        Ok(viewed)
    }

    async fn of_pull_request<T: serde::de::DeserializeOwned>(
        &self,
        query: &str,
        variables: Value,
    ) -> Result<T, GitHubError> {
        let found: OfRepository<Of<T>> = self.query(query, variables).await?;
        let found = found.repository.ok_or(GitHubError::NotShown)?.pull_request;
        found.ok_or(GitHubError::NoPullRequest)
    }
}

/// Marks a file of a pull request as viewed on GitHub or takes the mark away, because the person ticked the box for it.
/// To do it twice comes to the same.
///
/// # Errors
///
/// Fails when there is no such pull request or file in it, and when GitHub refuses it.
pub async fn mark_viewed(
    github: &GitHub,
    repository: &GitHubRepository,
    number: u32,
    path: &Way,
    is_viewed: bool,
) -> Result<(), GitHubError> {
    let Found { id } = (github.of_pull_request(FIND, about(repository, number))).await?;
    let how = if is_viewed { MARK } else { UNMARK };
    let _: Marked = (github.query(how, json!({ "pullRequest": id, "path": path }))).await?;
    Ok(())
}

fn about(repository: &GitHubRepository, number: u32) -> Value {
    json!({ "owner": repository.owner(), "name": repository.name(), "number": number })
}
