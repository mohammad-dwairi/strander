//! The program `strander-mcp`, which an AI app such as Claude Code starts. It speaks the Model Context Protocol with that app over
//! its standard input and output, and passes each action on to the open Strander. It keeps nothing, reads no record and opens
//! no port. What it offers it knows by itself, so an app starts well while Strander is closed.

mod server;
mod skills;
mod strander;
mod three;

use std::io::Error;
use std::path::{Path, PathBuf};

use rmcp::ServiceExt;
use rmcp::transport::stdio;
use strander_core::foundation::config::Environment;

pub use server::{Offer, Server};

/// Serves the app that started this program, until it goes. It reaches the Strander with that identifier, and no other one on
/// this Mac.
///
/// # Errors
///
/// Fails when the environment is not one of Strander, and when the app does not speak the protocol.
pub fn run(identifier: &str) -> Result<(), Error> {
    let environment = Environment::read().map_err(Error::other)?;
    let folder = dirs::data_dir().ok_or_else(|| Error::other("There is no home folder."))?;
    let folder = environment.data_folder(&folder.join(identifier));
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?;
    let works_in = (environment.agent_folder).or_else(|| std::env::current_dir().ok());
    runtime.block_on(serve(&folder, works_in))
}

async fn serve(data_folder: &Path, works_in: Option<PathBuf>) -> Result<(), Error> {
    let service = Server::new(data_folder, works_in)
        .serve(stdio())
        .await
        .map_err(Error::other)?;
    service.waiting().await.map_err(Error::other)?;
    Ok(())
}
