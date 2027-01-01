use super::{DocumentAt, VersionText, Versions};
use crate::foundation::values::Line;
use crate::records::content::item::Item;
use crate::records::{RecordError, Records};

impl Records {
    /// The versions of a document, the last one first and without their texts.
    ///
    /// # Errors
    ///
    /// Fails when there is no such document in that place, and when the records cannot be read.
    pub async fn list_versions(&self, at: DocumentAt) -> Result<Versions, RecordError> {
        self.on_disk(move |store| store.list_versions(at)).await
    }

    /// What a document said at the version `number`.
    ///
    /// # Errors
    ///
    /// Fails when there is no such version, and when the records cannot be read.
    pub async fn read_version(
        &self,
        at: DocumentAt,
        number: u32,
    ) -> Result<VersionText, RecordError> {
        self.on_disk(move |store| store.read_version(at, number))
            .await
    }

    /// Makes what a document says at `revision` a version, or gives the last one that name when it says the same and is of
    /// whoever asks.
    ///
    /// # Errors
    ///
    /// Fails when the document is not at `revision`, and when the records cannot be written.
    pub async fn save_version(
        &self,
        at: DocumentAt,
        revision: u32,
        name: Option<Line<120>>,
    ) -> Result<Versions, RecordError> {
        self.on_disk(move |store| store.save_version(at, revision, name))
            .await
    }

    /// Lets a document say again what it said at the version `number`, as a new version. What was typed since the last one
    /// becomes a version first.
    ///
    /// # Errors
    ///
    /// Fails when the document is not at `revision`, when there is no such version, and when the records cannot be written.
    pub async fn go_back_to_version(
        &self,
        at: DocumentAt,
        revision: u32,
        number: u32,
    ) -> Result<Item, RecordError> {
        self.on_disk(move |store| store.go_back_to_version(at, revision, number))
            .await
    }

    /// Notes that the person looked at the versions until `number`.
    ///
    /// # Errors
    ///
    /// Fails when there is no such document in that place, and when the records cannot be written.
    pub async fn note_versions_seen(&self, at: DocumentAt, number: u32) -> Result<(), RecordError> {
        self.on_disk(move |store| store.note_versions_seen(at, number))
            .await
    }
}
