//! Copies of documents and pages for others. The window says what is in one, and the person chooses where it goes in a dialog of
//! the system. Nothing is sent anywhere.

use std::collections::HashMap;

use serde::Deserialize;
use strander_core::pages;
use strander_core::records::{Content, RecordError, Records};
use strander_core::values::{Id, Line, Text};
use tauri::{Runtime, State, WebviewWindow};
use ts_rs::TS;

use super::arguments::{Checked, NoArguments};
use super::error::CommandError;
use crate::files::Files;
use crate::printing;

/// The most of what the window drew, in UTF-16 code units.
const MOST: usize = 8_000_000;

/// A copy to save, under the name of what it is of.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct CopyToSave {
    #[ts(type = "string")]
    title: Line<200>,
    copy: Copied,
}

/// What is in a copy.
#[derive(Debug, Deserialize, TS)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
#[ts(export)]
pub enum Copied {
    /// A document as one file that a browser shows: what the window drew, and the rules of style for that.
    Document {
        #[ts(type = "string")]
        html: Text<MOST>,
        #[ts(type = "string")]
        style: Text<MOST>,
        /// The colour of the project that it is in.
        #[serde(deserialize_with = "Option::deserialize")]
        project: Option<String>,
    },
    /// A page of HTML.
    Page {
        #[ts(type = "string")]
        workspace_id: Id,
        #[serde(deserialize_with = "Option::deserialize")]
        #[ts(type = "string | null")]
        project_id: Option<Id>,
        #[ts(type = "string")]
        id: Id,
        #[serde(deserialize_with = "Option::deserialize")]
        project: Option<String>,
    },
    Markdown {
        #[ts(type = "string")]
        text: Text<MOST>,
    },
}

/// Lets the person choose where a copy goes, and says whether they did.
#[tauri::command]
pub async fn save_copy(
    records: State<'_, Records>,
    files: State<'_, Files>,
    args: Checked<CopyToSave>,
) -> Result<bool, CommandError> {
    let Checked(CopyToSave { title, copy }) = args;
    let title = title.as_str();
    let (ending, file) = match copy {
        Copied::Document {
            html,
            style,
            project,
        } => {
            let mut inside = HashMap::new();
            for [workspace, project, id] in pages::pages_in(html.as_str()) {
                if let Some(page) = page_at(&records, &workspace, &project, &id).await {
                    inside.insert(id, page);
                }
            }
            let file = pages::document(
                title,
                html.as_str(),
                style.as_str(),
                project.as_deref(),
                |id| inside.get(id).cloned(),
            );
            ("html", file)
        }
        Copied::Page {
            workspace_id,
            project_id,
            id,
            project,
        } => {
            let item = records.read_item(workspace_id, project_id, id).await?;
            let Content::Page(page) = item.details.content else {
                return Err(RecordError::ItemNotFound.into());
            };
            let file = pages::saved(title, page.html.as_str(), project.as_deref());
            ("html", file)
        }
        Copied::Markdown { text } => ("md", format!("{}\n", text.as_str())),
    };
    let Some(to) = files.choose_place(pages::file_name(title, ending)).await else {
        return Ok(false);
    };
    records.save_file(file.into_bytes(), to).await?;
    Ok(true)
}

/// The HTML of a page that stands in a document, or nothing when there is none by now.
async fn page_at(records: &Records, workspace: &str, project: &str, id: &str) -> Option<String> {
    let project = match project {
        "-" => None,
        project => Some(Id::parse(project)?),
    };
    let item = records.read_item(Id::parse(workspace)?, project, Id::parse(id)?);
    match item.await.ok()?.details.content {
        Content::Page(page) => Some(page.html.as_str().to_owned()),
        _ => None,
    }
}

/// Opens the dialog of the system to print what the window shows, which can make a PDF of it too.
#[tauri::command]
pub async fn print_copy<R: Runtime>(
    window: WebviewWindow<R>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    printing::print(&window).map_err(CommandError::internal)
}
