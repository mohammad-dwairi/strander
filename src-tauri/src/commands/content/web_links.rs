//! The links of the web in an item: their pages in the person's browser, and the previews of these. The page asks for either only when
//! the person presses for it. No address is asked, and no browser opened, when an item is opened or changed.

use serde::Deserialize;
use strander_core::foundation::values::{Id, WebAddress};
use strander_core::records::{LinkPreview, Records};
use strander_core::web_pages::WebPages;
use tauri::State;
use ts_rs::TS;

use crate::commands::arguments::Checked;
use crate::commands::error::CommandError;
use crate::system::open::Browser;

/// A page of the web that a link leads to.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PageOfWeb {
    #[ts(type = "string")]
    address: WebAddress,
}

/// A link of the web in an item.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct WebLinkOfItem {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    #[ts(type = "string")]
    address: WebAddress,
}

/// Opens a page of the web in the person's browser.
#[tauri::command]
pub async fn open_web_page(
    browser: State<'_, Browser>,
    args: Checked<PageOfWeb>,
) -> Result<(), CommandError> {
    let Checked(PageOfWeb { address }) = args;
    match browser.show_page(&address) {
        Ok(true) => Ok(()),
        Ok(false) => Err(CommandError::user(
            "web.no-browser",
            "No app opened the page.",
        )),
        Err(error) => Err(CommandError::internal(error)),
    }
}

/// Reads what the page of a link showed when the person last asked for that, or nothing. No site is asked.
#[tauri::command]
pub async fn read_link_preview(
    records: State<'_, Records>,
    args: Checked<WebLinkOfItem>,
) -> Result<Option<LinkPreview>, CommandError> {
    let Checked(link) = args;
    let place = (link.workspace_id, link.project_id);
    let kept = records.read_link_preview(place.0, place.1, link.id, link.address);
    Ok(kept.await?)
}

/// Asks the site of a link what its page shows, and keeps that with the item.
#[tauri::command]
pub async fn get_link_preview(
    records: State<'_, Records>,
    pages: State<'_, WebPages>,
    args: Checked<WebLinkOfItem>,
) -> Result<LinkPreview, CommandError> {
    let Checked(WebLinkOfItem {
        workspace_id,
        project_id,
        id,
        address,
    }) = args;
    // No site is asked for an item that is not there.
    let kept = records.read_link_preview(workspace_id, project_id, id, address.clone());
    kept.await?;
    let page = pages.read(address.clone()).await?;
    Ok(records
        .keep_link_preview(workspace_id, project_id, id, address, page)
        .await?)
}
