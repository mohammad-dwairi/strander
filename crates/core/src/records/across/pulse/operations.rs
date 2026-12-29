use time::OffsetDateTime;

use super::Pulse;
use crate::foundation::values::{Day, Id};
use crate::records::RecordError;
use crate::records::Records;

impl Records {
    /// How the work in a workspace goes. The caller says when each day began, the first one first, and which one is today,
    /// because only that knows the clock of the person.
    ///
    /// # Errors
    ///
    /// Fails when the workspace does not exist, and when the records cannot be read.
    pub async fn read_pulse(
        &self,
        workspace: Id,
        days: Vec<OffsetDateTime>,
        today: Day,
    ) -> Result<Pulse, RecordError> {
        self.on_disk(move |store| store.read_pulse(workspace, &days, today))
            .await
    }
}
