//! The links of the web in an item: their pages in the person's browser. The page asks for one only when the person presses the link.

use serde::Deserialize;
use strander_core::foundation::values::WebAddress;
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
