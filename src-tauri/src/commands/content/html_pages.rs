//! The code of a page of HTML, which runs only while the person wants it to.

use serde::Deserialize;
use strander_core::foundation::values::{Id, Line};
use strander_core::html_pages::{self, Look};
use strander_core::records::{RecordError, Records};
use tauri::{Runtime, State, WebviewWindow};
use ts_rs::TS;

use crate::commands::arguments::{Checked, NoArguments};
use crate::commands::error::CommandError;
use crate::html_pages::{PageAt, run};

/// The page to run, how it looks and where it is.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PageToRun {
    #[ts(type = "string")]
    workspace_id: Id,
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project_id: Option<Id>,
    #[ts(type = "string")]
    id: Id,
    /// The one that the person saw when they pressed "Run". What was written since never runs by that.
    revision: u32,
    is_light: bool,
    /// The colour of the project that it is in.
    #[serde(deserialize_with = "Option::deserialize")]
    #[ts(type = "string | null")]
    project: Option<Line<20>>,
    place: PagePlace,
}

/// Where a page that runs is in the window, in its pixels, from the top left.
#[derive(Debug, Clone, Copy, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PagePlace {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

impl From<PagePlace> for run::Place {
    fn from(place: PagePlace) -> Self {
        // No screen is larger.
        let [x, y, width, height] =
            [place.x, place.y, place.width, place.height].map(|side| side.clamp(0.0, 20_000.0));
        Self {
            x,
            y,
            width,
            height,
        }
    }
}

/// Where such a page is now, or nothing while something of the window is above it.
#[derive(Debug, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct PagePlacing {
    #[serde(deserialize_with = "Option::deserialize")]
    place: Option<PagePlace>,
}

/// Runs the code of a page, because the person pressed "Run".
#[tauri::command]
pub async fn run_page<R: Runtime>(
    window: WebviewWindow<R>,
    records: State<'_, Records>,
    args: Checked<PageToRun>,
) -> Result<(), CommandError> {
    let Checked(asked) = args;
    let turn = run::Turn::next(window.label());
    let at = PageAt {
        workspace: asked.workspace_id,
        project: asked.project_id,
        id: asked.id,
    };
    let page = at.read(&records).await?;
    if page.revision != asked.revision {
        return Err(RecordError::ItemChanged.into());
    }
    let look = Look {
        is_light: asked.is_light,
        project: asked.project.as_ref().map(Line::as_str),
    };
    let file = html_pages::running(&page.html, look);
    run::start(&window, turn, file, asked.place.into())
        .await
        .map_err(CommandError::internal)
}

#[tauri::command]
pub async fn place_page<R: Runtime>(
    window: WebviewWindow<R>,
    args: Checked<PagePlacing>,
) -> Result<(), CommandError> {
    let Checked(PagePlacing { place }) = args;
    run::place(&window, place.map(Into::into)).map_err(CommandError::internal)
}

#[tauri::command]
pub async fn stop_page<R: Runtime>(
    window: WebviewWindow<R>,
    args: Checked<NoArguments>,
) -> Result<(), CommandError> {
    let Checked(NoArguments {}) = args;
    run::stop(&window).map_err(CommandError::internal)
}
