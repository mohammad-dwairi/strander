//! What the person allowed, kept in the file `agents.json` beside the records.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use strander_core::local::{self, LocalError};
use strander_core::records::AppName;
use time::OffsetDateTime;
use ts_rs::TS;

const FILE_NAME: &str = "agents.json";
const VERSION: u64 = 3;
/// What an approval covers: all that apps can do in this Strander. With one more, every app is asked about once more, so an
/// action that does more than the person was told gets a new number, a new list in the test below, and its words in
/// `ApprovalDialog.tsx`.
pub(crate) const COVERS: u32 = 8;
/// The identifier of Strander itself, which has no other word in its name.
const IDENTIFIER: &str = "io.dwairi.strander";

/// Whether apps can connect, and which ones may.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct Access {
    version: u64,
    pub(crate) is_on: bool,
    pub(crate) allowed: Vec<AllowedApp>,
}

/// An app that the person let use Strander.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
#[ts(export)]
pub struct AllowedApp {
    #[ts(type = "string")]
    pub name: AppName,
    #[serde(with = "time::serde::rfc3339")]
    #[ts(type = "string")]
    pub allowed_at: OffsetDateTime,
    /// What the approval covers. The first ones did not say it.
    #[serde(default = "first")]
    pub covers: u32,
    /// Whether the person let it use Personal too. Without a word of theirs it is told nothing of it, whatever else it may do.
    #[serde(default)]
    pub uses_personal: bool,
}

const fn first() -> u32 {
    1
}

/// An app that wants to use Strander, for the person to decide.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct WaitingApp {
    #[ts(type = "string")]
    pub name: AppName,
    /// What the person allowed it before, when it can do more by now.
    pub covered: Option<u32>,
    /// Whether it could use Personal then.
    pub used_personal: bool,
}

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

impl Default for Access {
    /// Off, until the person turns it on.
    fn default() -> Self {
        Self {
            version: VERSION,
            is_on: false,
            allowed: Vec::new(),
        }
    }
}

impl Access {
    pub(crate) fn read(data_folder: &Path) -> Result<Self, LocalError> {
        let access: Option<Self> = local::read(&file(data_folder), VERSION)?;
        Ok(access.map_or_else(Self::default, |access| Self {
            version: VERSION,
            ..access
        }))
    }

    pub(crate) fn write(&self, data_folder: &Path) -> Result<(), LocalError> {
        local::write(&file(data_folder), self)
    }

    /// What the person allowed this app, if they did.
    pub(crate) fn covered(&self, name: &AppName) -> Option<u32> {
        let app = self.allowed.iter().find(|app| app.name == *name);
        app.map(|app| app.covers)
    }

    /// Whether the person allowed this app all that it can do.
    pub(crate) fn has(&self, name: &AppName) -> bool {
        self.covered(name) >= Some(COVERS)
    }

    /// Whether the person let this app use Personal.
    pub(crate) fn uses_personal(&self, name: &AppName) -> bool {
        (self.allowed.iter()).any(|app| app.name == *name && app.uses_personal)
    }

    pub(crate) fn forget(&mut self, name: &AppName) {
        self.allowed.retain(|app| app.name != *name);
    }
}

fn file(data_folder: &Path) -> PathBuf {
    data_folder.join(FILE_NAME)
}

/// The name of an app as the person reads it. A few apps give the name of a package, and one that nobody can read gives
/// nothing.
pub(crate) fn app_name(given: &str) -> Option<AppName> {
    let known = match given {
        "claude-code" => "Claude Code",
        "claude-ai" => "Claude",
        "codex-mcp-client" => "Codex",
        "cursor-vscode" => "Cursor",
        "gemini-cli-mcp-client" => "Gemini CLI",
        other => other,
    };
    AppName::parse(&seen(known, 60)).ok()
}

/// The name of an app with that of one of its agents, for what this one does. No app has such a name itself.
pub(crate) fn agent_name(app: &AppName, agent: &str) -> Option<AppName> {
    let agent = seen(agent, 40);
    let agent = agent.trim();
    if agent.is_empty() {
        return None;
    }
    AppName::parse(&format!("{} ({agent})", app.as_str())).ok()
}

/// Whether something was done by this app, whichever of its agents it was.
pub(crate) fn is_of(by: &AppName, app: &AppName) -> bool {
    let rest = by.as_str().strip_prefix(app.as_str());
    rest.is_some_and(|rest| rest.is_empty() || rest.starts_with(" (") && rest.ends_with(')'))
}

/// A name without signs that nobody sees, which would make two look the same, and without parentheses, in which the name of
/// an agent stands.
fn seen(name: &str, most: usize) -> String {
    (name.chars())
        .filter(|sign| {
            !matches!(sign, '(' | ')' | '\u{ad}' | '\u{61c}' | '\u{180e}' | '\u{200b}'..='\u{200f}'
                | '\u{2028}'..='\u{202e}' | '\u{2060}'..='\u{206f}' | '\u{feff}' | '\u{e0000}'..='\u{e007f}')
        })
        .take(most)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn name(given: &str) -> Option<String> {
        app_name(given).map(|name| name.as_str().to_owned())
    }

    #[test]
    fn should_give_an_app_a_name_that_a_person_can_read() {
        assert_eq!(name("claude-code").as_deref(), Some("Claude Code"));
        assert_eq!(name("My agent").as_deref(), Some("My agent"));
        assert_eq!(name("Claude\u{200b} Code").as_deref(), Some("Claude Code"));
        assert_eq!(name("Edoc\u{202e} edualC").as_deref(), Some("Edoc edualC"));
        assert_eq!(name(&"a".repeat(500)).map(|name| name.len()), Some(60));
        assert_eq!(name("a\nb"), None);
        assert_eq!(name(" \u{200b} "), None);
    }

    #[test]
    fn should_keep_what_was_allowed_and_start_with_nothing() {
        let folder = tempfile::tempdir().unwrap();
        let first = Access::read(folder.path()).unwrap();
        assert_eq!((first.is_on, first.allowed.len()), (false, 0));

        let name = app_name("claude-code").unwrap();
        let access = Access {
            is_on: true,
            allowed: vec![AllowedApp {
                name: name.clone(),
                allowed_at: OffsetDateTime::now_utc(),
                covers: COVERS,
                uses_personal: false,
            }],
            ..first
        };
        access.write(folder.path()).unwrap();

        assert_eq!(Access::read(folder.path()).unwrap(), access);
        assert!(access.has(&name) && !access.has(&app_name("Codex").unwrap()));
    }

    #[test]
    fn should_know_that_an_older_approval_covers_less() {
        let folder = tempfile::tempdir().unwrap();
        let old = r#"{"version": 1, "isOn": true,
            "allowed": [{"name": "Claude Code", "allowedAt": "2026-12-20T10:00:00Z"}]}"#;
        std::fs::write(file(folder.path()), old).unwrap();

        let access = Access::read(folder.path()).unwrap();

        let name = app_name("claude-code").unwrap();
        assert!(access.is_on && !access.has(&name));
        assert_eq!(access.covered(&name), Some(1));
        assert!(!access.uses_personal(&name), "nobody said it before");
    }

    /// Whoever adds an action says here whether the person was told of it. It belongs to the last list when the words of the
    /// last approval have it already, and else to a new one.
    #[test]
    fn should_say_of_each_action_which_approval_covers_it() {
        let covered: [&[&str]; COVERS as usize] = [
            &[
                "get_context",
                "list_projects",
                "list_contents",
                "search",
                "read_item",
                "read_items",
                "read_tracker",
                "read_ticket",
                "create_plan",
                "change_plan",
                "create_document",
                "create_scratch",
                "change_document",
                "create_ticket",
                "change_ticket",
                "comment_on_ticket",
                "add_criterion",
                "tick_criterion",
                "link",
                "report_status",
                "ask_person",
                "wait_for_answer",
            ],
            &[
                "list_changes",
                "read_change",
                "create_project",
                "change_project",
                "create_folder",
                "rename_folder",
                "sort_folder",
                "move",
                "create_reminder",
                "change_reminder",
                "undo_change",
                "create_canvas",
                "draw_diagram",
                "change_canvas",
                "create_tracker",
                "change_tracker",
                "plan_sprint",
                "change_sprint",
                "finish_sprint",
                "claim_ticket",
                "release_ticket",
                "change_comment",
                "change_criterion",
                "unlink",
            ],
            &[
                "read_pull_request",
                "read_pull_request_file",
                "comment_on_pull_request",
                "change_review_comment",
            ],
            &["post_announcement", "change_announcement"],
            &["pin", "unpin"],
            &["link_pull_request", "unlink_pull_request"],
            &["create_page", "change_page"],
            // The same two, since a page can have code in it that the person runs.
            &[],
        ];
        let mut covered = covered.concat();
        let mut all: Vec<_> = (crate::actions::all().iter())
            .map(|action| action.name)
            .collect();
        covered.sort_unstable();
        all.sort_unstable();

        assert_eq!(covered, all);
    }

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
