//! A newer Strander: whether there is one, and putting it in the place of this one. Strander looks at its start and once a day, as
//! [`by_itself`] says. It downloads, installs and restarts only by a press of the person.
//!
//! The windows share what is known, so that one can show what another began. This file knows the steps, and [`from_github`]
//! where a version comes from.

mod by_itself;
mod from_github;

use std::pin::Pin;
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use serde::Serialize;
use strander_core::records::DATABASE_VERSION;
use thiserror::Error;
use ts_rs::TS;

pub use by_itself::start;
pub use from_github::plugin;

/// Why there is no newer Strander now.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Error)]
pub enum UpdateError {
    #[error("GitHub did not answer, or has no version to install.")]
    Unreachable,
    #[error("What GitHub answered is not a version that the owner of Strander signed.")]
    Refused,
    #[error("The new version could not take the place of this one.")]
    NotInstalled,
    #[error("Another version is there by now.")]
    Changed,
    #[error("A version is being installed already.")]
    UnderWay,
    #[error("No version was installed.")]
    Nothing,
}

/// What takes a while.
pub type Work<T> = Pin<Box<dyn Future<Output = Result<T, UpdateError>> + Send>>;

/// Is told how much of a version is here, in percent.
pub type Progress = Arc<dyn Fn(u8) + Send + Sync>;

type Look = Box<dyn Fn() -> Work<Option<Release>> + Send + Sync>;
type Install = Arc<dyn Fn(Progress) -> Work<()> + Send + Sync>;

/// A newer version that is there to be installed.
#[derive(Clone)]
pub struct Release {
    version: String,
    notes: String,
    /// The version of its database.
    database: i64,
    install: Install,
}

impl Release {
    /// One that `install` downloads, checks and puts in the place of this one.
    pub fn new(
        version: String,
        notes: String,
        database: i64,
        install: impl Fn(Progress) -> Work<()> + Send + Sync + 'static,
    ) -> Self {
        Self {
            version,
            notes,
            database,
            install: Arc::new(install),
        }
    }
}

/// What the page shows of it.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UpdateState {
    /// The version that runs.
    current: String,
    /// A newer one, or null when this one is the newest.
    found: Option<NewVersion>,
    stage: UpdateStage,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NewVersion {
    version: String,
    /// What is new in it, in Markdown.
    notes: String,
    /// Whether it does not read what this one keeps, sets that aside and begins with nothing.
    starts_empty: bool,
}

/// How far the newer version is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, TS)]
#[serde(tag = "is", rename_all = "lowercase")]
#[ts(export)]
pub enum UpdateStage {
    #[default]
    Waiting,
    Downloading {
        percent: u8,
    },
    /// It is there from the next launch on.
    Installed,
}

/// The versions after this one.
pub struct Updates {
    current: String,
    look: Look,
    known: Arc<Mutex<Known>>,
}

#[derive(Default)]
struct Known {
    found: Option<Release>,
    stage: UpdateStage,
}

impl Updates {
    /// The updates of the version `current`, of which `look` finds the newest.
    pub fn new(
        current: String,
        look: impl Fn() -> Work<Option<Release>> + Send + Sync + 'static,
    ) -> Self {
        Self {
            current,
            look: Box::new(look),
            known: Arc::default(),
        }
    }

    /// Looks for a newer version, unless one is on its way or installed. Then it says how far that is.
    ///
    /// # Errors
    ///
    /// Fails when the answer does not come, or is none.
    pub async fn check(&self) -> Result<UpdateState, UpdateError> {
        if self.known().stage == UpdateStage::Waiting {
            let found = (self.look)().await?;
            let mut known = self.known();
            // Another window can have begun meanwhile.
            if known.stage == UpdateStage::Waiting {
                known.found = found;
            }
        }
        Ok(self.state())
    }

    /// Downloads the version that the person read about and puts it in the place of this one, which goes on until it ends.
    ///
    /// # Errors
    ///
    /// Fails when it is not the one that was found, and when it cannot be downloaded, checked or put there. This version stays then.
    pub async fn install(&self, version: &str) -> Result<UpdateState, UpdateError> {
        let install = {
            let mut known = self.known();
            if known.stage != UpdateStage::Waiting {
                return Err(UpdateError::UnderWay);
            }
            let found = known.found.as_ref();
            let Some(found) = found.filter(|found| found.version == version) else {
                return Err(UpdateError::Changed);
            };
            let install = Arc::clone(&found.install);
            known.stage = UpdateStage::Downloading { percent: 0 };
            install
        };
        let shared = Arc::clone(&self.known);
        let progress = move |percent| lock(&shared).stage = UpdateStage::Downloading { percent };
        let done = install(Arc::new(progress)).await;
        self.known().stage = match done {
            Ok(()) => UpdateStage::Installed,
            Err(_) => UpdateStage::Waiting,
        };
        done.map(|()| self.state())
    }

    /// Whether a newer version is in the place of this one, so that a restart leads to it.
    ///
    /// # Errors
    ///
    /// Fails when there is none.
    pub fn ensure_installed(&self) -> Result<(), UpdateError> {
        match self.known().stage {
            UpdateStage::Installed => Ok(()),
            _ => Err(UpdateError::Nothing),
        }
    }

    /// What is known by now, without a word to GitHub.
    pub fn state(&self) -> UpdateState {
        let known = self.known();
        UpdateState {
            current: self.current.clone(),
            found: known.found.as_ref().map(|found| NewVersion {
                version: found.version.clone(),
                notes: found.notes.clone(),
                starts_empty: found.database > DATABASE_VERSION,
            }),
            stage: known.stage,
        }
    }

    fn known(&self) -> MutexGuard<'_, Known> {
        lock(&self.known)
    }
}

fn lock(known: &Mutex<Known>) -> MutexGuard<'_, Known> {
    known.lock().unwrap_or_else(PoisonError::into_inner)
}
