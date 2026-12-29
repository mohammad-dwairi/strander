//! What the pages of the web showed that the links of an item lead to, as they were when the person asked for a preview of each. So
//! a document shows them without asking a site again. Nobody wrote them, so they are no change of the item.

mod operations;
mod store;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use serde::Serialize;
use time::OffsetDateTime;
use ts_rs::TS;

use crate::web_pages::WebPage;
pub(in crate::records) use store::remove_all_of;

/// The most previews that are kept of one item. The oldest one makes room.
pub const MOST_PREVIEWS: usize = 50;

/// What a page showed. It has a title or a summary at least.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LinkPreview {
    pub title: Option<String>,
    pub summary: Option<String>,
    /// The bytes of a PNG, a JPEG, a GIF or a WebP, in Base64.
    pub picture: Option<String>,
    /// When the site was asked.
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub read_at: OffsetDateTime,
}

impl LinkPreview {
    fn of(page: WebPage, read_at: OffsetDateTime) -> Self {
        Self {
            title: page.title,
            summary: page.summary,
            picture: page.picture.map(|bytes| STANDARD.encode(bytes)),
            read_at,
        }
    }
}
