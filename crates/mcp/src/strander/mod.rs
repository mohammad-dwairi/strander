//! The way to the open Strander. It is found with the first action, and again after Strander was closed and opened.

mod app;
mod line;

use std::path::{Path, PathBuf};

use serde_json::{Map, Value};
use strander_agents::wire::{Beginning, FromHelper};

pub(crate) use app::App;

/// What an AI reads when there is nobody to ask.
const NOT_OPEN: &str = "Strander does not answer. Either it is not open, or AI access is turned off in it. Ask the person to open Strander and to look at \"AI access\" in the menu of the gear.";

pub(crate) struct Strander {
    socket: PathBuf,
    line: tokio::sync::Mutex<Option<line::Line>>,
}

impl Strander {
    pub(crate) fn new(data_folder: &Path) -> Self {
        Self {
            socket: strander_agents::wire::socket(data_folder),
            line: tokio::sync::Mutex::new(None),
        }
    }

    /// Asks the open Strander what an AI in `folder` is told at its start. It says nothing to an app that is not allowed.
    pub(crate) async fn begin(&self, app: App, folder: &Path) -> Option<Beginning> {
        let folder = folder.to_owned();
        let answer = self.ask(&app, |id| FromHelper::Begin { id, folder }).await;
        let answer = answer.ok()?.wait().await?;
        if !answer.is_done {
            return None;
        }
        serde_json::from_str(&answer.text).ok()
    }

    /// Has the open Strander do an action, and gives its words, the result or why it did nothing, and the instructions of the
    /// person that go with them.
    pub(crate) async fn call(
        &self,
        app: App,
        action: &str,
        arguments: Map<String, Value>,
    ) -> (Result<String, String>, Option<String>) {
        let action = action.to_owned();
        let call = |id| FromHelper::Call {
            id,
            action,
            arguments,
        };
        let asked = match self.ask(&app, call).await {
            Ok(asked) => asked,
            Err(why) => return (Err(why), None),
        };
        match asked.wait().await {
            Some(answer) if answer.is_done => (Ok(answer.text), answer.instructions),
            Some(answer) => (Err(answer.text), answer.instructions),
            None => (Err("Strander was closed, or AI access was turned off, before it answered. What you asked for may be done or not: look before you do it again.".to_owned()), None),
        }
    }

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
