//! What Strander does without a window. This crate never depends on Tauri, so its logic is tested without starting the
//! app.

pub mod code;
pub mod config;
pub mod git;
pub mod github;
pub mod local;
pub mod logging;
pub mod notices;
pub mod pages;
mod programs;
pub mod records;
pub mod terminals;
pub mod values;
