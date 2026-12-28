use strander_core::records::AppName;

/// The name of an app as the person reads it. A few apps give the name of a package, and one that nobody can read gives
/// nothing.
#[cfg_attr(not(unix), expect(dead_code, reason = "no app connects there"))]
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
}
