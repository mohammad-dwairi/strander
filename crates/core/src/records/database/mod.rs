//! The database of every record, `strander.db` in the data folder: SQLite, in the app itself. Each function here is one
//! transaction, so that a change and what [`changes`] says of it are both there or neither is, whatever happens to
//! the app meanwhile. Another process can read and write it at the same time.
//!
//! What cannot be read is refused and stays as it is, and so does what a newer Strander wrote. What an older one wrote is
//! set aside, and a new database begins.

pub(super) mod changes;
pub(super) mod columns;
mod opening;

use std::io;
use std::ops::Deref;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, PoisonError};

use rusqlite::{Connection, Transaction, TransactionBehavior};

use crate::foundation::values::Id;
use crate::records::RecordError;
pub use changes::{Actor, AppName};
pub use opening::VERSION;
use opening::open;

/// The database, which the first call opens, for somebody who reads and changes it. The calls of this process run one at a
/// time, and each blocks on the disk. Clones share the database.
#[derive(Debug, Clone)]
pub(super) struct Store {
    pub(super) data_folder: PathBuf,
    hooks: Hooks,
    connection: Arc<Mutex<Option<Connection>>>,
    actor: Actor,
    /// Whether nothing is said of Personal.
    pub(super) is_without_personal: bool,
}

/// What those do who keep files beside the database, at the moments that only the database knows. It names none of them.
#[derive(Debug, Clone, Copy)]
pub(super) struct Hooks {
    /// Before the database is opened. Each gets the data folder.
    pub(super) before_open: fn(&Path),
    /// Fills a new database, in the transaction that makes its tables.
    pub(super) fill_new: fn(&Transaction<'_>) -> Result<(), RecordError>,
    /// After each change.
    pub(super) changed: fn(&Connection, &Path),
}

/// A transaction that changes something, and who asked for it.
pub(super) struct Writing<'t> {
    transaction: &'t Transaction<'t>,
    pub(super) actor: &'t Actor,
}

impl<'t> Deref for Writing<'t> {
    type Target = Transaction<'t>;

    fn deref(&self) -> &Self::Target {
        self.transaction
    }
}

impl Store {
    pub(super) fn new(data_folder: &Path, hooks: Hooks) -> Self {
        Self {
            data_folder: data_folder.to_owned(),
            hooks,
            connection: Arc::new(Mutex::new(None)),
            actor: Actor::Person,
            is_without_personal: false,
        }
    }

    /// The same database for somebody else.
    pub(super) fn by(&self, actor: Actor) -> Self {
        Self {
            actor,
            ..self.clone()
        }
    }

    /// The same database for somebody who is told nothing of Personal.
    pub(super) fn without_personal(&self) -> Self {
        Self {
            is_without_personal: true,
            ..self.clone()
        }
    }

    /// Gives `work` the records as they are at one moment.
    pub(super) fn read<T>(
        &self,
        work: impl FnOnce(&Transaction<'_>) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        self.with(TransactionBehavior::Deferred, work)
    }

    /// The same for work that changes them, while nothing else does. When it fails nothing is changed.
    pub(super) fn write<T>(
        &self,
        work: impl FnOnce(&Writing<'_>) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        let done = self.with(TransactionBehavior::Immediate, |transaction| {
            work(&Writing {
                transaction,
                actor: &self.actor,
            })
        })?;
        let kept = (self.connection.lock()).unwrap_or_else(PoisonError::into_inner);
        if let Some(connection) = &*kept {
            (self.hooks.changed)(connection, &self.data_folder);
        }
        Ok(done)
    }

    fn with<T>(
        &self,
        behavior: TransactionBehavior,
        work: impl FnOnce(&Transaction<'_>) -> Result<T, RecordError>,
    ) -> Result<T, RecordError> {
        // A panic while it was held rolled its transaction back.
        let mut kept = (self.connection.lock()).unwrap_or_else(PoisonError::into_inner);
        let connection = match &mut *kept {
            Some(connection) => connection,
            None => kept.insert(open(&self.data_folder, VERSION, self.hooks)?),
        };
        let done = (|| {
            let transaction = connection.transaction_with_behavior(behavior)?;
            let result = work(&transaction)?;
            transaction.commit()?;
            Ok(result)
        })();
        // The next call opens the file that the person put in the place of a damaged one.
        if matches!(done, Err(RecordError::Damaged(_))) {
            *kept = None;
        }
        done
    }
}

/// Whether any workspace has a record of `table` with this id. An id comes from the caller, and one that somebody else has is
/// answered as not found, so that nobody learns of it.
pub(super) fn is_taken(
    transaction: &Transaction<'_>,
    table: &'static str,
    id: Id,
) -> rusqlite::Result<bool> {
    transaction
        .prepare_cached(&format!("SELECT 1 FROM {table} WHERE id = ?1"))?
        .exists([id])
}

pub(super) fn on_disk(error: io::Error) -> RecordError {
    RecordError::Storage(error.to_string())
}
