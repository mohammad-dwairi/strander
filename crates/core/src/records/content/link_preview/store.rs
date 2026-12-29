use rusqlite::{OptionalExtension, Transaction, params};
use time::OffsetDateTime;

use super::{LinkPreview, MOST_PREVIEWS};
use crate::foundation::values::{Id, WebAddress};
use crate::records::RecordError;
use crate::records::content::item::kind_of;
use crate::records::database::Store;
use crate::records::database::columns::Moment;
use crate::web_pages::WebPage;

impl Store {
    pub(super) fn read_link_preview(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        address: &WebAddress,
    ) -> Result<Option<LinkPreview>, RecordError> {
        self.read_place(workspace, project, |transaction, at| {
            kind_of(transaction, at, id)?;
            let kept = transaction
                .prepare_cached(
                    "SELECT title, summary, picture, read_at FROM link_previews
                     WHERE item_id = ?1 AND address = ?2",
                )?
                .query_row(params![id, address.as_str()], |row| {
                    let page = WebPage {
                        title: row.get("title")?,
                        summary: row.get("summary")?,
                        picture: row.get("picture")?,
                    };
                    let Moment(read_at) = row.get("read_at")?;
                    Ok(LinkPreview::of(page, read_at))
                })
                .optional()?;
            Ok(kept)
        })
    }

    pub(super) fn keep_link_preview(
        &self,
        workspace: Id,
        project: Option<Id>,
        id: Id,
        address: &WebAddress,
        page: WebPage,
    ) -> Result<LinkPreview, RecordError> {
        self.write_place(workspace, project, |transaction, at| {
            kind_of(transaction, at, id)?;
            let now = OffsetDateTime::now_utc();
            transaction.execute(
                "INSERT OR REPLACE INTO link_previews (item_id, address, title, summary, picture, read_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    id,
                    address.as_str(),
                    page.title,
                    page.summary,
                    page.picture,
                    Moment(now)
                ],
            )?;
            transaction.execute(
                "DELETE FROM link_previews WHERE item_id = ?1 AND number NOT IN
                   (SELECT number FROM link_previews WHERE item_id = ?1 ORDER BY number DESC LIMIT ?2)",
                params![id, MOST_PREVIEWS],
            )?;
            Ok(LinkPreview::of(page, now))
        })
    }
}

/// Forgets every preview of an item.
pub(in crate::records) fn remove_all_of(
    transaction: &Transaction<'_>,
    item: Id,
) -> rusqlite::Result<()> {
    transaction
        .prepare_cached("DELETE FROM link_previews WHERE item_id = ?1")?
        .execute([item])?;
    Ok(())
}
