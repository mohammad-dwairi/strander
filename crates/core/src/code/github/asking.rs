use serde::Deserialize;
use serde::de::DeserializeOwned;
use serde_json::{Value, json};

use super::GitHub;
use super::failure::{GitHubError, known, unknown};
use super::program::Program;
use crate::foundation::programs::Done;
use crate::foundation::values::CommitId;

/// What GitHub answers to a query. It can give a part of it, and say why the rest is not there.
#[derive(Deserialize)]
struct Answer {
    data: Option<Value>,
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
pub(super) struct OfRepository<T> {
    pub(super) repository: Option<T>,
}

/// The hash of a commit, where it is all that is asked for.
#[derive(Deserialize)]
pub(super) struct Sha {
    pub(super) sha: CommitId,
}

impl GitHub {
    /// What GitHub answers to a query of its GraphQL.
    pub(super) async fn query<T: DeserializeOwned>(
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
        match serde_json::from_slice::<Answer>(&done.output) {
            Ok(answer) => {
                let refused = (answer.errors.iter())
                    .find_map(|refusal| known(&refusal.kind, &refusal.message));
                let has_repository =
                    (answer.data.as_ref()).is_some_and(|data| !data["repository"].is_null());
                match (answer.data, refused) {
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
    pub(super) async fn get<T: DeserializeOwned>(
        &self,
        path: &str,
        filter: &str,
    ) -> Result<T, GitHubError> {
        let args = ["--method", "GET", "--jq", filter, path];
        let done = self.program()?.run(&args, None).await?;
        if !done.is_well {
            return Err(done.into());
        }
        serde_json::from_slice(&done.output).map_err(|_| unknown())
    }

    /// What is at `address` on GitHub's servers, byte for byte: a whole address, or one of its REST that leads to a file.
    pub(super) async fn fetch(&self, address: &str) -> Result<Done, GitHubError> {
        // The REST tells of a file in JSON unless it is asked for the file itself.
        let accept = if address.starts_with("https://") {
            "Accept: */*"
        } else {
            "Accept: application/vnd.github.raw"
        };
        let args = ["--method", "GET", "--header", accept, address];
        self.program()?.run(&args, None).await
    }

    /// Sends `what` to an address of GitHub's REST.
    pub(super) async fn post(&self, path: &str, what: &Value) -> Result<Done, GitHubError> {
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
