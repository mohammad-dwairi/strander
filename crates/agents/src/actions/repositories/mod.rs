//! Which repository on GitHub an app means, among those that the person turned this on for. GitHub is asked nothing.

use strander_core::code::github::{self, GitHubError};
use strander_core::foundation::values::{GitHubRepository, Id};
use strander_core::records::Records;

use super::refusal::Refusal;

/// The repository that an app named, or the only one there is, of those that the person turned this on for in a project. It
/// comes with a codebase of it.
pub(super) async fn allowed_repository(
    records: &Records,
    workspace: Id,
    project: Id,
    named: Option<&str>,
) -> Result<(Id, GitHubRepository), Refusal> {
    let mut allowed = Vec::new();
    for codebase in records.list_codebases(workspace, project).await? {
        match github::allowed(&codebase).await {
            Ok(repository) => allowed.push((codebase.id, repository)),
            Err(GitHubError::NotAllowed) => {}
            Err(error) => return Err(error.into()),
        }
    }
    if allowed.is_empty() {
        return Err(GitHubError::NotAllowed.into());
    }
    let repository = the_one(allowed.iter().map(|(_, repository)| repository), named)?;
    (allowed.into_iter())
        .find(|(_, one)| *one == repository)
        .ok_or_else(|| GitHubError::NotAllowed.into())
}

/// The repository that an app named, or the only one there is.
pub(super) fn the_one<'a>(
    all: impl Iterator<Item = &'a GitHubRepository>,
    named: Option<&str>,
) -> Result<GitHubRepository, Refusal> {
    let mut all: Vec<_> = all.collect();
    // Which codebase comes first decides nothing here.
    all.sort_by_key(ToString::to_string);
    all.dedup();
    let one = match named {
        // GitHub does not tell capitals apart.
        Some(named) => (all.iter()).find(|one| one.to_string().eq_ignore_ascii_case(named.trim())),
        None => all.first().filter(|_| all.len() == 1),
    };
    if let Some(one) = one {
        return Ok((*one).clone());
    }
    let all: Vec<_> = all.iter().map(ToString::to_string).collect();
    Err(Refusal(format!(
        "Name one of these as `repository`: {}. Strander reaches no other here.",
        all.join(", ")
    )))
}
