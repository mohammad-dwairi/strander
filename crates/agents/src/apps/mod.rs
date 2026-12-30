//! What Strander knows of the apps while it is open: what the person allowed, who is connected and what they do. A connection
//! changes it from the side of an app, and [`agents`](crate::agents) from the side of the person.

use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};

use strander_core::code::github::GitHub;
use strander_core::foundation::local_files::LocalError;
use strander_core::foundation::values::Id;
use strander_core::records::{AppName, Records};
use tokio::sync::watch;
use tokio::task;

use crate::access::{Access, Helper};
use crate::claims::Claims;
use crate::open::OpenWindows;
use crate::sessions::Session;

/// The apps as they are now. Clones are the same.
#[derive(Clone)]
pub(crate) struct Apps(Arc<Shared>);

struct Shared {
    records: Records,
    github: GitHub,
    data_folder: PathBuf,
    helper: Helper,
    state: Mutex<State>,
    /// Counts what the person can see change.
    version: watch::Sender<u32>,
}

#[derive(Default)]
pub(crate) struct State {
    pub(crate) access: Access,
    pub(crate) open: OpenWindows,
    pub(crate) sessions: Vec<Session>,
    pub(crate) claims: Claims,
    /// The apps that the person has not decided about, and which connection asks.
    pub(crate) waiting: Vec<(Id, AppName)>,
    /// The connections that the person refused.
    pub(crate) refused: Vec<Id>,
    /// Counts what apps changed in the records.
    pub(crate) changes: u32,
}

impl Apps {
    pub(crate) fn new(
        records: Records,
        github: GitHub,
        data_folder: &Path,
        helper: Helper,
    ) -> Self {
        Self(Arc::new(Shared {
            records,
            github,
            data_folder: data_folder.to_owned(),
            helper,
            state: Mutex::default(),
            version: watch::Sender::new(1),
        }))
    }

    pub(crate) fn records(&self) -> &Records {
        &self.0.records
    }

    pub(crate) fn github(&self) -> &GitHub {
        &self.0.github
    }

    pub(crate) fn helper(&self) -> &Helper {
        &self.0.helper
    }

    pub(crate) fn data_folder(&self) -> &Path {
        &self.0.data_folder
    }

    pub(crate) fn state(&self) -> MutexGuard<'_, State> {
        // Each change of it is whole, so it is right also after a panic elsewhere.
        self.0.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    /// The version of what the person can see, to wait for the next one.
    pub(crate) fn versions(&self) -> watch::Receiver<u32> {
        self.0.version.subscribe()
    }

    pub(crate) fn changed(&self) {
        self.0
            .version
            .send_modify(|version| *version = version.wrapping_add(1));
    }

    /// Reads what the person allowed.
    pub(crate) async fn read_access(&self) -> Result<(), LocalError> {
        let access = self.blocking(Access::read).await?;
        self.state().access = access;
        Ok(())
    }

    /// Changes what is allowed, on the disk first. One such change comes after another, for which whoever calls it sees.
    pub(crate) async fn keep(&self, change: impl FnOnce(&mut Access)) -> Result<(), LocalError> {
        // What a newer Strander wrote, or what is damaged, is not written over.
        let mut access = self.blocking(Access::read).await?;
        change(&mut access);
        let written = access.clone();
        self.blocking(move |folder| written.write(folder)).await?;
        self.state().access = access;
        Ok(())
    }

    async fn blocking<T: Send + 'static>(
        &self,
        work: impl FnOnce(&Path) -> Result<T, LocalError> + Send + 'static,
    ) -> Result<T, LocalError> {
        let folder = self.0.data_folder.clone();
        task::spawn_blocking(move || work(&folder))
            .await
            .unwrap_or_else(|error| Err(LocalError::Io(std::io::Error::other(error))))
    }
}
