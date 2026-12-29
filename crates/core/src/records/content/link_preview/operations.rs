use super::LinkPreview;
use crate::foundation::values::{Id, WebAddress};
use crate::records::{RecordError, Records};
use crate::web_pages::WebPage;

impl Records {
    /// What the page at `address` showed when the person last asked for a preview of it in the item `id`, or nothing when they never
    /// did.
    ///
    /// # Errors
    ///
    /// Fails when the item does not exist there, and when the records cannot be read.
    pub async fn read_link_preview(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        address: WebAddress,
    ) -> Result<Option<LinkPreview>, RecordError> {
        self.on_disk(move |store| store.read_link_preview(workspace, project, id, &address))
            .await
    }

    /// Keeps what the page at `address` shows by now, in the place of what it showed before. It changes the revision of nothing.
    ///
    /// # Errors
    ///
    /// Fails when the item does not exist there, and when the records cannot be read or written.
    pub async fn keep_link_preview(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        address: WebAddress,
        page: WebPage,
    ) -> Result<LinkPreview, RecordError> {
        self.on_disk(move |store| store.keep_link_preview(workspace, project, id, &address, page))
            .await
    }
}
