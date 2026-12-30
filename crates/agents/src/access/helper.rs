use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// The identifier of Strander itself, which has no other word in its name.
const IDENTIFIER: &str = "io.dwairi.strander";

/// The program that an app starts to reach Strander.
#[derive(Debug, Clone, PartialEq)]
pub struct Helper {
    /// The name that an app keeps this Strander under, so that several on one Mac do not take each other's place.
    pub(super) name: String,
    pub(super) path: String,
    /// The profile of this launch, which the helper has to be started with too.
    pub(super) profile: Option<String>,
}

/// An app that Strander knows the command of.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, TS)]
#[serde(rename_all = "kebab-case")]
#[ts(export)]
pub enum KnownApp {
    Claude,
    Codex,
}

/// What connects each app: a command for a terminal, or for any other app the one that it starts by itself.
#[derive(Debug, Clone, PartialEq, Serialize, TS)]
#[ts(export)]
pub struct AppCommands {
    pub claude: String,
    pub codex: String,
    pub other: String,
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
            name,
            path,
            profile,
        }
    }

    /// The whole line that adds Strander to an app.
    #[must_use]
    pub fn command_for(&self, app: KnownApp) -> String {
        let Self { name, .. } = self;
        let env = match self.variable() {
            Some(variable) => format!("--env {variable} "),
            None => String::new(),
        };
        let path = quoted(&self.path);
        match app {
            KnownApp::Claude => format!("claude mcp add {env}--scope user {name} -- {path}"),
            KnownApp::Codex => format!("codex mcp add {name} {env}-- {path}"),
        }
    }

    pub(crate) fn commands(&self) -> AppCommands {
        let path = quoted(&self.path);
        AppCommands {
            claude: self.command_for(KnownApp::Claude),
            codex: self.command_for(KnownApp::Codex),
            other: match self.variable() {
                Some(variable) => format!("env {variable} {path}"),
                None => path,
            },
        }
    }

    /// The variable that names the profile, as a shell takes it.
    fn variable(&self) -> Option<String> {
        let profile = self.profile.as_ref()?;
        Some(quoted(&format!("STRANDER_PROFILE={profile}")))
    }
}

/// A word as a shell takes it, whatever is in it.
fn quoted(word: &str) -> String {
    let is_plain = |sign: char| sign.is_ascii_alphanumeric() || "_@%+=:,./-".contains(sign);
    if !word.is_empty() && word.chars().all(is_plain) {
        word.to_owned()
    } else {
        format!("'{}'", word.replace('\'', "'\\''"))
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

    #[test]
    fn should_give_each_app_the_command_that_connects_it() {
        let path = "/Applications/Strander.app/Contents/MacOS/strander-mcp";
        let commands = Helper::new(path.into(), None, IDENTIFIER).commands();

        assert_eq!(
            commands.claude,
            format!("claude mcp add --scope user strander -- {path}")
        );
        assert_eq!(commands.codex, format!("codex mcp add strander -- {path}"));
        assert_eq!(commands.other, path);
    }

    #[test]
    fn should_quote_what_a_shell_would_read_and_name_the_profile() {
        let path = "/Users/o'neil/My Apps/strander-mcp";
        let commands = Helper::new(path.into(), Some("dev".into()), IDENTIFIER).commands();
        let quoted = r"'/Users/o'\''neil/My Apps/strander-mcp'";

        assert_eq!(
            commands.claude,
            format!(
                "claude mcp add --env STRANDER_PROFILE=dev --scope user strander-dev -- {quoted}"
            )
        );
        assert_eq!(
            commands.codex,
            format!("codex mcp add strander-dev --env STRANDER_PROFILE=dev -- {quoted}")
        );
        assert_eq!(commands.other, format!("env STRANDER_PROFILE=dev {quoted}"));
    }
}
