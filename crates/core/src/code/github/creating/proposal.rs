use std::fmt::Write;

use super::start::{MOST_COMMITS, NewCommit, NewCommits};
use super::{LONGEST_TEXT, LONGEST_TITLE};
use crate::code::files::Code;
use crate::code::github::pull_requests::line;
use crate::foundation::values::{Way, turns_direction};

/// Where a repository can have a text that each pull request begins with.
const TEMPLATES: [&str; 6] = [
    ".github/pull_request_template.md",
    ".github/PULL_REQUEST_TEMPLATE.md",
    "pull_request_template.md",
    "PULL_REQUEST_TEMPLATE.md",
    "docs/pull_request_template.md",
    "docs/PULL_REQUEST_TEMPLATE.md",
];

/// What a pull request would say: as its commit does, or with a line for each one when there are several.
pub(super) fn said(new: &NewCommits, template: Option<&str>) -> (String, String) {
    let parts: Vec<_> = (new.commits.iter())
        .filter(|commit| !commit.is_merge)
        .map(|NewCommit { message, .. }| {
            let (first, rest) = message.trim().split_once('\n').unwrap_or((message, ""));
            (line(first.trim()), rest.trim())
        })
        .collect();
    let title = parts.first().map(|(first, _)| first.as_str());
    let mut text = match parts.as_slice() {
        [(_, rest)] => (*rest).to_owned(),
        all => {
            let mut list = String::new();
            for (first, _) in all {
                let _ = writeln!(list, "- {first}");
            }
            if new.count as usize > MOST_COMMITS {
                let _ = writeln!(list, "- And {} more", new.count as usize - MOST_COMMITS);
            }
            list
        }
    };
    if let Some(template) = template {
        text = format!("{}\n\n{template}", text.trim_end());
    }
    let text: String = (text.chars())
        .filter(|sign| matches!(sign, '\n' | '\t') || !sign.is_control())
        .filter(|sign| !turns_direction(*sign))
        .collect();
    (
        cut(title.unwrap_or_default(), LONGEST_TITLE),
        cut(text.trim(), LONGEST_TEXT),
    )
}

/// The start of a text, as long as a value can be.
fn cut(text: &str, most: usize) -> String {
    let mut length = 0;
    let fits = text.chars().take_while(|sign| {
        length += sign.len_utf16();
        length <= most
    });
    fits.collect()
}

/// The text that the repository wants each pull request to begin with, as the checked-out branch has it.
pub(super) async fn template(folder: &std::path::Path) -> Option<String> {
    let code = Code::new(folder);
    for place in TEMPLATES {
        let way = Way::parse(place).ok()?;
        if let Ok(Some(file)) = code.read(way, None).await {
            return Some(file.text.trim().to_owned()).filter(|text| !text.is_empty());
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::foundation::values::{Line, Text};

    fn commits(messages: &[&str]) -> NewCommits {
        NewCommits {
            count: messages.len().try_into().unwrap(),
            commits: (messages.iter())
                .map(|one| NewCommit {
                    sha: String::new(),
                    message: (*one).to_owned(),
                    is_merge: one.starts_with("Merge "),
                })
                .collect(),
            base: String::new(),
            files: Vec::new(),
        }
    }

    #[test]
    fn should_say_what_the_commits_say() {
        let one = commits(&["Ask once\n\nIt was \u{202e}slow.\n"]);
        let several = commits(&["Ask once\n\nWhy", "Test it"]);

        assert_eq!(said(&one, None), ("Ask once".into(), "It was slow.".into()));
        assert_eq!(
            said(&several, Some("## Checked")),
            (
                "Ask once".into(),
                "- Ask once\n- Test it\n\n## Checked".into()
            )
        );
        // All of them are merges.
        assert_eq!(
            said(&commits(&["Merge x"]), None),
            (String::new(), String::new())
        );
    }

    #[test]
    fn should_say_no_more_than_github_takes() {
        let long = format!("{}\n\n{}", "ä".repeat(300), "x".repeat(70_000));

        let (title, text) = said(&commits(&[&long]), None);

        assert!(Line::<LONGEST_TITLE>::parse(&title).is_ok());
        assert!(Text::<LONGEST_TEXT>::parse(&text).is_ok());
    }
}
