//! The images of a pull request, which come from GitHub's own servers alone.

mod address;

use tokio::sync::Semaphore;

use self::address::ImageAddress;
pub use self::address::WrittenAddress;
use super::GitHub;
use super::failure::GitHubError;
use crate::code::files::is_shown;
use crate::foundation::values::GitHubRepository;

/// The largest image that is shown, in bytes, which is the most that GitHub takes of one.
const LARGEST: usize = 10 * 1024 * 1024;

/// How many are asked for at once: a text can have any number of them, and each is a program that runs.
static AT_ONCE: Semaphore = Semaphore::const_new(4);

impl GitHub {
    /// The image at `address`, which a text of a pull request of `repository` names, as GitHub has it.
    ///
    /// # Errors
    ///
    /// Fails when it is not on GitHub or none that can be shown, and when GitHub does not give it.
    pub async fn image(
        &self,
        repository: &GitHubRepository,
        address: &WrittenAddress,
    ) -> Result<Vec<u8>, GitHubError> {
        let address = ImageAddress::of(address, repository).ok_or(GitHubError::NoImage)?;
        let _turn = AT_ONCE.acquire().await;
        let done = self.fetch(address.as_str()).await?;
        if !done.is_well {
            return Err(done.into());
        }
        let is_one = !done.is_cut && done.output.len() <= LARGEST && is_shown(&done.output);
        is_one.then_some(done.output).ok_or(GitHubError::NoImage)
    }
}
