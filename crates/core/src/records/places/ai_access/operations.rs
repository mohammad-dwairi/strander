use super::{AiAccess, PlaceToOpen};
use crate::records::RecordError;
use crate::records::Records;
use crate::records::database::Store;

impl Records {
    /// What is open to AI apps, and what is not.
    ///
    /// # Errors
    ///
    /// Fails when the records cannot be read.
    pub async fn read_ai_access(&self) -> Result<AiAccess, RecordError> {
        self.on_disk(Store::read_ai_access).await
    }

    /// Opens `places` to AI apps, or closes them: all of them or none. It holds for the next thing that an app asks for.
    ///
    /// # Errors
    ///
    /// Fails when one of them does not exist, when an app asks for it, and when the records cannot be read or written.
    pub async fn open_to_ai(
        &self,
        places: Vec<PlaceToOpen>,
        is_open: bool,
    ) -> Result<AiAccess, RecordError> {
        self.on_disk(move |store| store.open_to_ai(&places, is_open))
            .await
    }

    /// Says whether the projects that are created later are open.
    ///
    /// # Errors
    ///
    /// Fails when an app asks for it, and when the records cannot be read or written.
    pub async fn open_new_to_ai(&self, is_open: bool) -> Result<AiAccess, RecordError> {
        self.on_disk(move |store| store.open_new_to_ai(is_open))
            .await
    }
}
