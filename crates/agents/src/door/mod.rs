//! Where the helpers of the apps reach the open Strander. It is there only while the person lets apps connect.

#[cfg(not(unix))]
mod none;
#[cfg(unix)]
mod socket;

#[cfg(not(unix))]
pub(crate) use none::Door;
#[cfg(unix)]
pub(crate) use socket::Door;
