//! The program `strander-mcp`, which an AI app such as Claude Code starts. It speaks the Model Context Protocol with that app over
//! its standard input and output, and passes each action on to the open Strander. It keeps nothing, reads no record and opens
//! no port. What it offers it knows by itself, so an app starts well while Strander is closed.

mod server;
mod skills;
mod strander;

use std::io::Error;
use std::path::Path;

use rmcp::ServiceExt;
use rmcp::transport::stdio;
use strander_core::config::Config;

pub use server::Server;

/// The name of Strander's data folder.
pub const IDENTIFIER: &str = "io.dwairi.strander";

/// Serves the app that started this program, until it goes.
///
/// # Errors
///
/// Fails when the environment is not one of Strander, and when the app does not speak the protocol.
pub fn run(configuration: &str) -> Result<(), Error> {
    let config = Config::load(configuration).map_err(Error::other)?;
    let folder = dirs::data_dir().ok_or_else(|| Error::other("There is no home folder."))?;
    let folder = config.data_folder(&folder.join(IDENTIFIER));
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?;
    runtime.block_on(serve(&folder))
}

async fn serve(data_folder: &Path) -> Result<(), Error> {
    let service = Server::new(data_folder)
        .serve(stdio())
        .await
        .map_err(Error::other)?;
    service.waiting().await.map_err(Error::other)?;
    Ok(())
}
