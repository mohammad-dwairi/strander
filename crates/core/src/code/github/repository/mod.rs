//! Which repository on GitHub a codebase leads to, by its remotes.

use serde::Serialize;
use ts_rs::TS;

use super::failure::GitHubError;
use crate::code::git::{GitError, Repository};
use crate::foundation::values::GitHubRepository;
use crate::records::Codebase;

const HOST: &str = "github.com";

/// Where GitHub takes SSH too, for networks that let nothing else through.
const SSH_HOST: &str = "ssh.github.com";

/// The remotes that a codebase asks for pull requests, the first one that is there. In a fork, `upstream` is where they are.
const FIRST: [&str; 3] = ["upstream", "github", "origin"];

/// Where the pull requests of a codebase are, as its Git says it.
#[derive(Debug, PartialEq, Eq, Serialize, TS)]
#[ts(export)]
pub struct GitHubPlace {
    /// The name of the remote.
    pub remote: String,
    /// The server that it is on, or nothing when it is on none, such as a folder.
    pub host: Option<String>,
    /// Nothing when it is not on GitHub.
    #[ts(type = "string | null")]
    pub repository: Option<GitHubRepository>,
}

/// Where the pull requests are of a codebase with these remotes, each with its name and its address, or nothing when it has none.
/// One on GitHub goes before the others.
pub fn place(remotes: &[(String, String)]) -> Option<GitHubPlace> {
    let rank = |name: &str| (FIRST.iter().position(|one| *one == name)).unwrap_or(FIRST.len());
    let mut all: Vec<_> = remotes
        .iter()
        .map(|(name, address)| {
            let (host, path) = parts(address).unzip();
            let is_ours = matches!(host.as_deref(), Some(HOST | SSH_HOST | "www.github.com"));
            GitHubPlace {
                remote: name.clone(),
                repository: path
                    .filter(|_| is_ours)
                    .and_then(|path| GitHubRepository::parse(&path)),
                host,
            }
        })
        .collect();
    all.sort_by_key(|place| (place.repository.is_none(), rank(&place.remote)));
    all.into_iter().next()
}

/// The same of a linked codebase, or nothing when it has no Git. Nothing goes over the network for it.
///
/// # Errors
///
/// Fails when Git cannot say its remotes.
pub async fn place_of(codebase: &Codebase) -> Result<Option<GitHubPlace>, GitError> {
    match Repository::at(codebase.folder.as_path()) {
        Some(repository) => Ok(place(&repository.remotes().await?)),
        None => Ok(None),
    }
}

/// The repository that the person turned this on for. When the remote leads to another one since, they are asked again.
///
/// # Errors
///
/// Fails with [`GitHubError::NotAllowed`] when there is none, and as [`place_of`] does.
pub async fn allowed(codebase: &Codebase) -> Result<GitHubRepository, GitHubError> {
    let repository = place_of(codebase).await?.and_then(|place| place.repository);
    let is_allowed = repository == codebase.pull_requests_of;
    (repository.filter(|_| is_allowed)).ok_or(GitHubError::NotAllowed)
}

/// The server and the path of an address that Git takes, without the name and the key that can stand in it.
fn parts(address: &str) -> Option<(String, String)> {
    let (server, path) = match address.split_once("://") {
        Some(("file", _)) => return None,
        Some((_, rest)) => rest.split_once('/')?,
        // `git@github.com:acme/shop`. A slash before the colon makes it a folder.
        None => (address.split_once(':')).filter(|(server, _)| !server.contains('/'))?,
    };
    let host = server.rsplit_once('@').map_or(server, |(_, host)| host);
    let host = host.split_once(':').map_or(host, |(host, _)| host);
    // The letter of a disk of Windows is no server.
    if host.len() < 2 {
        return None;
    }
    let path = path.trim_matches('/');
    let path = path.strip_suffix(".git").unwrap_or(path);
    Some((host.to_ascii_lowercase(), path.to_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(address: &str) -> GitHubPlace {
        place(&[("origin".into(), address.into())]).unwrap()
    }

    #[test]
    fn should_know_a_repository_of_github_by_each_address_that_git_takes() {
        for address in [
            "https://github.com/acme/shop.git",
            "https://github.com/acme/shop",
            "https://github.com/acme/shop/",
            "https://someone:ghp_secret@github.com/acme/shop.git",
            "https://GitHub.com/acme/shop.git",
            "git@github.com:acme/shop.git",
            "github.com:acme/shop",
            "ssh://git@github.com/acme/shop.git",
            "ssh://git@github.com:22/acme/shop.git",
            "ssh://git@ssh.github.com:443/acme/shop.git",
            "git://github.com/acme/shop",
        ] {
            let place = at(address);

            let repository = place.repository.expect(address);
            assert_eq!(repository.to_string(), "acme/shop", "{address}");
        }
    }

    #[test]
    fn should_take_no_other_server_for_github_and_never_repeat_a_key() {
        for (address, host) in [
            ("https://gitlab.com/acme/shop.git", Some("gitlab.com")),
            (
                "https://github.com.evil.example/acme/shop",
                Some("github.com.evil.example"),
            ),
            (
                "https://github.com@evil.example/acme/shop",
                Some("evil.example"),
            ),
            (
                "https://key:x@git.acme.example:8443/acme/shop",
                Some("git.acme.example"),
            ),
            ("https://github.com/acme", Some("github.com")),
            ("https://github.com/acme/shop/more", Some("github.com")),
            ("https://github.com/../shop", Some("github.com")),
            ("https://github.com/acme/..", Some("github.com")),
            ("git@github.com:--help/shop", Some("github.com")),
            ("git@github-work:acme/shop.git", Some("github-work")),
            ("/srv/git/shop.git", None),
            ("../github.com:acme/shop", None),
            ("file:///srv/git/shop.git", None),
            (r"C:\git\shop", None),
        ] {
            let place = at(address);

            assert_eq!(place.host.as_deref(), host, "{address}");
            assert_eq!(place.repository, None, "{address}");
        }
    }

    #[test]
    fn should_ask_where_the_pull_requests_of_a_fork_are() {
        let remote = |name: &str, address: &str| (name.to_owned(), address.to_owned());
        let own = remote("origin", "git@github.com:me/shop.git");
        let theirs = remote("upstream", "git@github.com:acme/shop.git");
        let elsewhere = remote("upstream", "git@gitlab.com:acme/shop.git");
        let name = |remotes: &[_]| {
            let repository = place(remotes).unwrap().repository;
            repository.map(|repository| repository.to_string())
        };

        assert_eq!(name(&[own.clone(), theirs]).as_deref(), Some("acme/shop"));
        assert_eq!(name(&[elsewhere, own]).as_deref(), Some("me/shop"));
        assert_eq!(place(&[]), None);
    }
}
