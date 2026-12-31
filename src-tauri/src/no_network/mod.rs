//! Leads everything that a view sends to the network to a server that is not there. A policy says what a page may load, and WebKit
//! can connect to a server without a load, such as when a link is pressed.
//!
//! This is below what a page can say or do: the process of WebKit for the network has it. The files of the app and its commands
//! have schemes of their own, which never get there.

#[cfg(target_os = "macos")]
mod macos;

#[cfg(target_os = "macos")]
pub(crate) use macos::lead;

/// The server: this computer itself, at the port to discard what comes, where nothing normally listens.
pub(crate) const HOST: &str = "127.0.0.1";
pub(crate) const PORT: &str = "9";
