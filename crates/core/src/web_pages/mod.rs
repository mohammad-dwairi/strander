//! What a page of the web says of itself, for the preview of a link: its title, a summary and a picture. A site is asked only when
//! the person presses for that, once for each press. Nothing else in Strander asks one.
//!
//! What a site answers is never trusted: it is cut to what is read, and becomes plain text and a picture of a known kind.

mod asking;
mod public;
mod reading;

use std::io;
use std::sync::Arc;

use tokio::task;

use crate::foundation::values::WebAddress;

/// What a page says of itself. It has a title or a summary at least.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct WebPage {
    pub title: Option<String>,
    pub summary: Option<String>,
    /// A PNG, a JPEG, a GIF or a WebP.
    pub picture: Option<Vec<u8>>,
}

/// Why there is no preview. It never says the address, nor what the site answered.
#[derive(Debug, Clone, Copy, PartialEq, Eq, thiserror::Error)]
pub enum WebError {
    #[error("The site could not be reached.")]
    Unreachable,
    #[error("The site took too long to answer.")]
    TooSlow,
    #[error("The address is one of the own network, which Strander never asks.")]
    NotPublic,
    #[error("The site showed no preview.")]
    NoPreview,
    #[error("The address leads to something that is no page.")]
    NoPage,
}

type Ask = dyn Fn(&WebAddress) -> Result<WebPage, WebError> + Send + Sync;

/// What asks the sites. Clones share it.
#[derive(Clone)]
pub struct WebPages(Arc<Ask>);

impl WebPages {
    /// Asks with `ask`, which may block.
    pub fn new(
        ask: impl Fn(&WebAddress) -> Result<WebPage, WebError> + Send + Sync + 'static,
    ) -> Self {
        Self(Arc::new(ask))
    }

    /// Asks the sites themselves, and nothing in the network of the person.
    pub fn of_web() -> Self {
        Self::new(|address| asking::ask(address, public::is_public))
    }

    /// Asks the site of `address` what its page says of itself.
    ///
    /// # Errors
    ///
    /// Fails when the site cannot be reached, and when it says nothing that a preview can show.
    pub async fn read(&self, address: WebAddress) -> Result<WebPage, WebError> {
        let ask = Arc::clone(&self.0);
        task::spawn_blocking(move || ask(&address))
            .await
            .unwrap_or(Err(WebError::NoPreview))
    }
}

impl From<ureq::Error> for WebError {
    fn from(error: ureq::Error) -> Self {
        match error {
            ureq::Error::Timeout(_) => Self::TooSlow,
            ureq::Error::Io(error) if public::is_refusal(&error) => Self::NotPublic,
            ureq::Error::Io(error) if error.kind() == io::ErrorKind::TimedOut => Self::TooSlow,
            ureq::Error::TooManyRedirects | ureq::Error::RedirectFailed => Self::NoPreview,
            _ => Self::Unreachable,
        }
    }
}
