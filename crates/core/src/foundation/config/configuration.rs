use serde::Deserialize;

use super::ConfigError;

/// What a build was made for.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[non_exhaustive]
pub struct Configuration {
    /// The build's name, such as `local`.
    pub name: String,
    /// Whether a launch may name a profile.
    pub allow_profiles: bool,
}

impl Configuration {
    /// Reads a configuration from its JSON text.
    ///
    /// # Errors
    ///
    /// Fails when a value is missing or has the wrong type, and when the text has a field the configuration does not
    /// know.
    pub fn parse(json: &str) -> Result<Self, ConfigError> {
        Ok(serde_json::from_str(json)?)
    }
}

#[cfg(test)]
pub(super) mod tests {
    use super::*;

    pub(in crate::foundation::config) fn with_profiles(allowed: bool) -> Configuration {
        Configuration::parse(&format!(
            r#"{{"name": "local", "allowProfiles": {allowed}}}"#
        ))
        .expect("the configuration is valid")
    }

    #[test]
    fn should_read_every_value() {
        let configuration = with_profiles(true);

        assert_eq!(configuration.name, "local");
        assert!(configuration.allow_profiles);
    }

    #[test]
    fn should_refuse_an_unknown_field_and_a_missing_one() {
        for json in [
            r#"{"name": "local", "allowProfiles": true, "other": 1}"#,
            r#"{"name": "local"}"#,
        ] {
            let result = Configuration::parse(json);

            assert!(
                matches!(result, Err(ConfigError::Configuration(_))),
                "{json}"
            );
        }
    }
}
