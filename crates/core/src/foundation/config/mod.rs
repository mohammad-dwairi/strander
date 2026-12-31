//! The environment the app was launched in, checked once at start.

mod environment;

pub(crate) use environment::OWN_VARIABLES;
pub use environment::{Environment, LogLevel, Profile};

/// Why a launch cannot start with its environment.
#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("STRANDER_PROFILE must be 1 to 32 characters of a to z, 0 to 9 and -.")]
    InvalidProfile,
    #[error("STRANDER_LOG_LEVEL must be error, warn, info or debug.")]
    InvalidLogLevel,
}
