use std::ffi::{OsStr, OsString};
use std::path::PathBuf;

use super::ConfigError;
use super::configuration::Configuration;

const PROFILE: &str = "STRANDER_PROFILE";
const LOG_LEVEL: &str = "STRANDER_LOG_LEVEL";

/// Claude Code says with it where it works, to each helper that it starts.
const AGENT_FOLDER: &str = "CLAUDE_PROJECT_DIR";

/// The variables that are for this launch of the app alone. A program that the app starts never gets them.
pub(crate) const OWN_VARIABLES: [&str; 3] = [PROFILE, LOG_LEVEL, "TAURI_WEBDRIVER_PORT"];

/// The variables that can name the language of a program, each enough by itself.
const LOCALE: [&str; 3] = ["LC_ALL", "LC_CTYPE", "LANG"];

/// The environment variables a launch accepts, each checked before anything uses it.
#[derive(Debug, Clone, PartialEq, Eq)]
#[non_exhaustive]
pub struct Environment {
    /// The profile named by `STRANDER_PROFILE`, when the build accepts one.
    pub profile: Option<Profile>,
    /// The level named by `STRANDER_LOG_LEVEL`, `info` when it is not set.
    pub log_level: LogLevel,
    /// Whether the launch names a language, for the programs that the app starts. One from the Finder does not.
    pub has_locale: bool,
    /// The folder in which the AI app works that started the helper, when it says so. A relative one is left out.
    pub agent_folder: Option<PathBuf>,
}

/// The name of a profile: 1 to 32 characters of `a` to `z`, `0` to `9` and `-`, so it is safe in a path.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Profile(String);

/// How much the app writes to its log.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum LogLevel {
    Error,
    Warn,
    #[default]
    Info,
    Debug,
}

impl Environment {
    #[expect(
        clippy::disallowed_methods,
        reason = "this is the one place that reads the environment"
    )]
    pub(super) fn read(configuration: &Configuration) -> Result<Self, ConfigError> {
        Self::read_from(configuration, |name| std::env::var_os(name))
    }

    pub(super) fn read_from(
        configuration: &Configuration,
        variable: impl Fn(&str) -> Option<OsString>,
    ) -> Result<Self, ConfigError> {
        let profile = variable(PROFILE)
            .map(|value| Profile::parse(&value, configuration))
            .transpose()?;
        let log_level = variable(LOG_LEVEL)
            .map(|value| LogLevel::parse(&value))
            .transpose()?
            .unwrap_or_default();
        let has_locale =
            (LOCALE.iter()).any(|name| variable(name).is_some_and(|value| !value.is_empty()));
        let agent_folder = variable(AGENT_FOLDER).map(PathBuf::from);
        Ok(Self {
            profile,
            log_level,
            has_locale,
            agent_folder: agent_folder.filter(|folder| folder.is_absolute()),
        })
    }
}

impl Profile {
    fn parse(value: &OsStr, configuration: &Configuration) -> Result<Self, ConfigError> {
        if !configuration.allow_profiles {
            return Err(ConfigError::ProfileNotAllowed);
        }
        value
            .to_str()
            .filter(|name| {
                (1..=32).contains(&name.len())
                    && name
                        .bytes()
                        .all(|byte| matches!(byte, b'a'..=b'z' | b'0'..=b'9' | b'-'))
            })
            .map(|name| Self(name.to_owned()))
            .ok_or(ConfigError::InvalidProfile)
    }

    /// The profile's name.
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl LogLevel {
    fn parse(value: &OsStr) -> Result<Self, ConfigError> {
        match value.to_str() {
            Some("error") => Ok(Self::Error),
            Some("warn") => Ok(Self::Warn),
            Some("info") => Ok(Self::Info),
            Some("debug") => Ok(Self::Debug),
            _ => Err(ConfigError::InvalidLogLevel),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::super::configuration::tests::with_profiles;
    use super::*;

    fn read(allow_profiles: bool, variables: &[(&str, &str)]) -> Result<Environment, ConfigError> {
        read_os(
            allow_profiles,
            variables
                .iter()
                .map(|&(name, value)| (name, OsString::from(value)))
                .collect(),
        )
    }

    fn read_os(
        allow_profiles: bool,
        variables: Vec<(&str, OsString)>,
    ) -> Result<Environment, ConfigError> {
        Environment::read_from(&with_profiles(allow_profiles), |name| {
            variables
                .iter()
                .find(|(variable, _)| *variable == name)
                .map(|(_, value)| value.clone())
        })
    }

    #[test]
    fn should_use_no_profile_and_info_when_nothing_is_set() {
        let environment = read(true, &[]).expect("the environment is valid");

        assert_eq!(environment.profile, None);
        assert_eq!(environment.log_level, LogLevel::Info);
    }

    #[test]
    fn should_tell_whether_the_launch_names_a_language() {
        let has_locale = |variables| read(true, variables).unwrap().has_locale;

        assert!(has_locale(&[("LANG", "en_GB.UTF-8")]));
        assert!(has_locale(&[("LC_CTYPE", "UTF-8")]));
        assert!(!has_locale(&[("LANG", "")]));
        assert!(!has_locale(&[]));
    }

    #[test]
    fn should_take_the_folder_of_an_agent_only_when_it_is_whole() {
        let folder = |value| read(true, &[(AGENT_FOLDER, value)]).unwrap().agent_folder;

        assert_eq!(folder("/code/shop"), Some(PathBuf::from("/code/shop")));
        assert_eq!(folder("shop"), None);
        assert_eq!(folder(""), None);
    }

    #[test]
    fn should_accept_a_profile_of_letters_digits_and_dashes() {
        for name in ["a", "alice-2", "0-test-person", &"z".repeat(32)] {
            let environment = read(true, &[(PROFILE, name)]).expect("the profile is valid");

            assert_eq!(
                environment.profile.map(|profile| profile.0),
                Some(name.to_owned())
            );
        }
    }

    #[test]
    fn should_refuse_a_profile_outside_the_pattern() {
        for name in [
            "",
            &"z".repeat(33),
            "Alice",
            "alice bob",
            "..",
            "../alice",
            "a/b",
            "a\\b",
            "ä",
        ] {
            let result = read(true, &[(PROFILE, name)]);

            assert!(
                matches!(result, Err(ConfigError::InvalidProfile)),
                "{name:?} was accepted"
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn should_refuse_a_profile_that_is_not_unicode() {
        use std::os::unix::ffi::OsStringExt;

        let result = read_os(true, vec![(PROFILE, OsString::from_vec(vec![b'a', 0xff]))]);

        assert!(matches!(result, Err(ConfigError::InvalidProfile)));
    }

    #[test]
    fn should_refuse_a_profile_when_the_configuration_does_not_allow_one() {
        let result = read(false, &[(PROFILE, "alice")]);

        assert!(matches!(result, Err(ConfigError::ProfileNotAllowed)));
    }

    #[test]
    fn should_accept_each_log_level() {
        let levels = [
            ("error", LogLevel::Error),
            ("warn", LogLevel::Warn),
            ("info", LogLevel::Info),
            ("debug", LogLevel::Debug),
        ];
        for (value, level) in levels {
            let environment = read(true, &[(LOG_LEVEL, value)]).expect("the level is valid");

            assert_eq!(environment.log_level, level);
        }
    }

    #[test]
    fn should_refuse_a_log_level_it_does_not_know() {
        for value in ["", "trace", "INFO", " info", "info\n"] {
            let result = read(true, &[(LOG_LEVEL, value)]);

            assert!(
                matches!(result, Err(ConfigError::InvalidLogLevel)),
                "{value:?} was accepted"
            );
        }
    }
}
