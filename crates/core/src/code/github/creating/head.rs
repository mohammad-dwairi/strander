use crate::code::git::{GitState, Repository};
use crate::code::github::{GitHubError, place};
use crate::foundation::values::GitHubRepository;

/// Where a branch is on GitHub.
pub(super) struct Head {
    pub(super) repository: GitHubRepository,
    pub(super) branch: String,
}

impl Head {
    /// Where the branch that is checked out goes to, or nothing when that is not on GitHub. One that was never pushed gets its
    /// own name at the remote that a push takes.
    pub(super) async fn of(
        repository: &Repository,
        state: &GitState,
    ) -> Result<Option<Self>, GitHubError> {
        let remotes = repository.remotes().await?;
        let (remote, branch) = match (&state.upstream, &state.branch) {
            (Some(upstream), _) => {
                // The name of a remote can have a slash in it too.
                let mut names: Vec<_> = remotes.iter().map(|(name, _)| name.as_str()).collect();
                names.sort_by_key(|name| std::cmp::Reverse(name.len()));
                let found = names.into_iter().find_map(|name| {
                    let branch = upstream.strip_prefix(name)?.strip_prefix('/')?;
                    Some((name.to_owned(), branch.to_owned()))
                });
                match found {
                    Some(found) => found,
                    // It follows another one on this Mac.
                    None => return Ok(None),
                }
            }
            (None, Some(branch)) => (repository.remote().await?, branch.clone()),
            (None, None) => return Ok(None),
        };
        let own: Vec<_> = (remotes.into_iter())
            .filter(|(name, _)| *name == remote)
            .collect();
        let repository = place(&own).and_then(|place| place.repository);
        Ok(repository.map(|repository| Self { repository, branch }))
    }

    /// As GitHub names it, also from another repository.
    pub(super) fn name(&self) -> String {
        format!("{}:{}", self.repository.owner(), self.branch)
    }

    pub(super) fn is(&self, repository: &GitHubRepository, branch: &str) -> bool {
        // GitHub does not tell the capitals of a repository apart.
        let same = self.repository.to_string();
        same.eq_ignore_ascii_case(&repository.to_string()) && self.branch == branch
    }
}
