//! The way to the open Strander. It is found with the first action, and again after Strander was closed and opened.

mod app;
#[cfg(unix)]
mod line;

use std::path::{Path, PathBuf};

use serde_json::{Map, Value};
use strander_agents::wire::Beginning;
#[cfg(unix)]
use strander_agents::wire::FromHelper;

pub(crate) use app::App;

/// What an AI reads when there is nobody to ask.
#[cfg_attr(not(unix), expect(dead_code, reason = "only a socket tells it"))]
const NOT_OPEN: &str = "Strander does not answer. Either it is not open, or AI access is turned off in it. Ask the person to open Strander and to look at \"AI access\" in the menu of the gear.";

pub(crate) struct Strander {
    #[cfg_attr(not(unix), expect(dead_code, reason = "only a socket is there"))]
    socket: PathBuf,
    #[cfg(unix)]
    line: tokio::sync::Mutex<Option<line::Line>>,
}

impl Strander {
    pub(crate) fn new(data_folder: &Path) -> Self {
        Self {
            socket: strander_agents::wire::socket(data_folder),
            #[cfg(unix)]
            line: tokio::sync::Mutex::new(None),
        }
    }

    #[cfg(not(unix))]
    pub(crate) async fn call(
        &self,
        _app: App,
        _action: &str,
        _arguments: Map<String, Value>,
    ) -> Result<String, String> {
        Err("Strander can only be reached on a Mac.".to_owned())
    }

    #[cfg(not(unix))]
    pub(crate) async fn begin(&self, _app: App, _folder: &Path) -> Option<Beginning> {
        None
    }

    /// Asks the open Strander what an AI in `folder` is told at its start. It says nothing to an app that is not allowed.
    #[cfg(unix)]
    pub(crate) async fn begin(&self, app: App, folder: &Path) -> Option<Beginning> {
        let folder = folder.to_owned();
        let answer = self.ask(&app, |id| FromHelper::Begin { id, folder }).await;
        let answer = answer.ok()?.wait().await?;
        if !answer.is_done {
            return None;
        }
        serde_json::from_str(&answer.text).ok()
    }

    /// Has the open Strander do an action, and gives its words: the result, or why it did nothing.
    #[cfg(unix)]
    pub(crate) async fn call(
        &self,
        app: App,
        action: &str,
        arguments: Map<String, Value>,
    ) -> Result<String, String> {
        let action = action.to_owned();
        let call = |id| FromHelper::Call {
            id,
            action,
            arguments,
        };
        match self.ask(&app, call).await?.wait().await {
            Some(answer) if answer.is_done => Ok(answer.text),
            Some(answer) => Err(answer.text),
            None => Err("Strander was closed, or AI access was turned off, before it answered. What you asked for may be done or not: look before you do it again.".to_owned()),
        }
    }

    #[cfg(unix)]
    async fn ask(
        &self,
        app: &App,
        says: impl FnOnce(u64) -> FromHelper,
    ) -> Result<line::Asked, String> {
        let mut kept = self.line.lock().await;
        // One that Strander ended is only noticed once something is asked of it.
        if kept.as_ref().is_some_and(line::Line::is_over) {
            *kept = None;
        }
        let line = match &mut *kept {
            Some(line) => line,
            None => {
                let new = line::Line::open(&self.socket, app).await;
                kept.insert(new.map_err(|_| NOT_OPEN.to_owned())?)
            }
        };
        Ok(line.ask(says))
    }
}
