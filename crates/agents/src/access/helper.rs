use serde::Serialize;
use ts_rs::TS;

/// The identifier of Strander itself, which has no other word in its name.
const IDENTIFIER: &str = "io.dwairi.strander";

/// The program that an app starts to reach Strander.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct Helper {
    /// The name that an app keeps this Strander under, so that several on one Mac do not take each other's place.
    pub name: String,
    pub path: String,
    /// The profile of this launch, which the helper has to be started with too.
    pub profile: Option<String>,
}

impl Helper {
    /// The one of the app with that identifier. Strander itself is `strander`, and another build of it or another profile has
    /// what sets it apart after that.
    #[must_use]
    pub fn new(path: String, profile: Option<String>, identifier: &str) -> Self {
        let apart = identifier.strip_prefix(IDENTIFIER).unwrap_or(identifier);
        let name = ["strander", apart, profile.as_deref().unwrap_or_default()]
            .into_iter()
            .flat_map(|part| part.split(|sign: char| !sign.is_ascii_alphanumeric()))
            .filter(|part| !part.is_empty())
            .collect::<Vec<_>>()
            .join("-");
        Self {
            path,
            name,
            profile,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_give_each_build_and_profile_a_name_of_its_own() {
        for (identifier, profile, name) in [
            ("io.dwairi.strander", None, "strander"),
            ("io.dwairi.strander", Some("dev"), "strander-dev"),
            (
                "io.dwairi.strander.codepreview",
                None,
                "strander-codepreview",
            ),
            (
                "io.dwairi.strander.codepreview",
                Some("e2e"),
                "strander-codepreview-e2e",
            ),
            ("com.acme.home", None, "strander-com-acme-home"),
        ] {
            let helper = Helper::new(String::new(), profile.map(str::to_owned), identifier);

            assert_eq!(helper.name, name);
        }
    }
}
