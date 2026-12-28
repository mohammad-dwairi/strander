//! The build's configuration and the environment the app was launched in, both checked once at start.

mod configuration;
mod environment;

use std::path::{Path, PathBuf};

pub use configuration::Configuration;
pub(crate) use environment::OWN_VARIABLES;
pub use environment::{Environment, LogLevel, Profile};

/// What a launch of the app was built for and started with.
#[derive(Debug, Clone)]
#[non_exhaustive]
pub struct Config {
    pub configuration: Configuration,
    pub environment: Environment,
}

impl Config {
    /// Reads the build's configuration from its JSON text, then the process's environment.
    ///
    /// # Errors
    ///
    /// Fails when the configuration is not valid, or when a variable holds a value the build does not accept.
    pub fn load(configuration: &str) -> Result<Self, ConfigError> {
        let configuration = Configuration::parse(configuration)?;
        let environment = Environment::read(&configuration)?;
        Ok(Self {
            configuration,
            environment,
        })
    }

    /// The folder the app keeps its files in: `app_data` itself, or `profiles/<name>` under it when the launch named
    /// a profile.
    pub fn data_folder(&self, app_data: &Path) -> PathBuf {
        match &self.environment.profile {
            Some(profile) => app_data.join("profiles").join(profile.as_str()),
            None => app_data.to_path_buf(),
        }
    }
}

/// Why a launch cannot start with its configuration or its environment.
#[derive(Debug, thiserror::Error)]
pub enum ConfigError {
    #[error("The build's configuration is not valid: {0}.")]
    Configuration(#[from] serde_json::Error),
    #[error("STRANDER_PROFILE is set, but this build does not accept profiles. Unset it.")]
    ProfileNotAllowed,
    #[error("STRANDER_PROFILE must be 1 to 32 characters of a to z, 0 to 9 and -.")]
    InvalidProfile,
    #[error("STRANDER_LOG_LEVEL must be error, warn, info or debug.")]
    InvalidLogLevel,
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;

    /// The local configuration, launched with `profile` when one is given.
    pub(crate) fn config(profile: Option<&str>) -> Config {
        let configuration = configuration::tests::with_profiles(true);
        let environment = Environment::read_from(&configuration, |name| match (name, profile) {
            ("STRANDER_PROFILE", Some(profile)) => Some(profile.into()),
            _ => None,
        })
        .expect("the environment is valid");
        Config {
            configuration,
            environment,
        }
    }

    #[test]
    fn should_keep_files_in_the_app_data_folder_without_a_profile() {
        let config = config(None);

        let folder = config.data_folder(Path::new("/data"));

        assert_eq!(folder, Path::new("/data"));
    }

    #[test]
    fn should_keep_files_in_the_profile_folder_with_a_profile() {
        let config = config(Some("alice"));

        let folder = config.data_folder(Path::new("/data"));

        assert_eq!(folder, Path::new("/data/profiles/alice"));
    }
}
