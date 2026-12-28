//! The pages of HTML, which were written by others: an AI app, or whoever made a file. Each is one sealed file. [`show`] serves it
//! still, for the frame that draws it, and [`run`] runs its code, when the person says so.

pub mod run;
mod show;

use strander_core::foundation::values::Id;
use strander_core::html_pages::HEADERS;
use strander_core::records::{Content, RecordError, Records};
use tauri::http::{Response, StatusCode};

pub(crate) use show::is_page;
pub use show::serve;

/// Which page it is.
#[derive(Debug, Clone, Copy)]
pub(crate) struct PageAt {
    pub workspace: Id,
    /// Nothing for one that is in the workspace itself.
    pub project: Option<Id>,
    pub id: Id,
}

/// A page as it is kept.
#[derive(Debug)]
pub(crate) struct KeptPage {
    pub html: String,
    pub revision: u32,
}

impl PageAt {
    /// Reads the parts of an address, in which a page of the workspace itself has "-" for its project.
    pub(crate) fn parse(workspace: &str, project: &str, id: &str) -> Option<Self> {
        Some(Self {
            workspace: Id::parse(workspace)?,
            project: match project {
                "-" => None,
                project => Some(Id::parse(project)?),
            },
            id: Id::parse(id)?,
        })
    }

    /// The page there.
    ///
    /// # Errors
    ///
    /// Fails when there is none, or an item of another kind.
    pub(crate) async fn read(self, records: &Records) -> Result<KeptPage, RecordError> {
        let item = records.read_item(self.workspace, self.project, self.id);
        let item = item.await?;
        match item.details.content {
            Content::Page(page) => Ok(KeptPage {
                html: page.html.as_str().to_owned(),
                revision: item.revision,
            }),
            _ => Err(RecordError::ItemNotFound),
        }
    }
}

/// The whole file under a policy, or one without a word when there is no such page.
fn sealed(page: Option<String>, policy: &str) -> Response<Vec<u8>> {
    let status = match page {
        Some(_) => StatusCode::OK,
        None => StatusCode::NOT_FOUND,
    };
    let headers = HEADERS.iter().fold(
        Response::builder()
            .status(status)
            .header("Content-Security-Policy", policy)
            .header("Cache-Control", "no-store"),
        |response, (name, value)| response.header(*name, *value),
    );
    headers
        .body(page.unwrap_or_default().into_bytes())
        .expect("the headers are valid")
}
