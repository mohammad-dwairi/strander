//! AI access: the apps that a person lets read and write in Strander, such as Claude Code.
//!
//! All of it is here. An app starts the program `strander-mcp`, which speaks the Model Context Protocol with it and is in
//! `crates/mcp`. That one reaches the open Strander by a socket in the data folder, which [`door`] answers, and says which
//! [`actions`] to run. What the person allowed is kept by [`access`], and what they see meanwhile by [`sessions`].
//!
//! Nothing here knows the protocol, and nothing in the core knows of this crate: an action works with
//! [`Records`](strander_core::records::Records) as any other caller does, under the name of the app.

mod access;
pub mod actions;
mod agents;
#[cfg_attr(not(unix), expect(dead_code, reason = "no app connects there"))]
mod apps;
mod claims;
#[cfg_attr(not(unix), expect(dead_code, reason = "no app connects there"))]
mod connection;
mod door;
mod open;
mod sessions;
pub mod wire;

pub use access::{AllowedApp, AppCommands, Extension, Helper, KnownApp, WaitingApp};
pub use agents::{AccessError, Agents, AgentsState};
pub use claims::Claim;
pub use open::{OpenFile, OpenNow};
pub use sessions::{Agent, AgentStatus, Answer, Question};
