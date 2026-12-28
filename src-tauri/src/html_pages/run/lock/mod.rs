//! What refuses every load of a page that runs, whatever its policy says. Each system has its own.

#[cfg(target_os = "macos")]
mod macos;
#[cfg(not(target_os = "macos"))]
mod other;

#[cfg(target_os = "macos")]
pub(super) use macos::{Lock, end, ready};
#[cfg(not(target_os = "macos"))]
pub(super) use other::{Lock, end, ready};
