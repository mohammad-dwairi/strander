use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};

/// The longest way, in bytes, which is about what the systems take.
const LONGEST: usize = 4_096;

/// The way from the folder of a codebase to a file or a folder in it, such as `src/main.rs`: names with a slash between
/// each two. It is empty for the folder of the codebase itself, never goes up, and never into Git's own folder.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord, Serialize)]
pub struct Way(String);

impl Way {
    /// The way that `text` is.
    ///
    /// # Errors
    ///
    /// Fails with the rule that `text` breaks, and never with the text.
    pub fn parse(text: &str) -> Result<Self, &'static str> {
        if text.len() > LONGEST {
            return Err("a way is too long");
        }
        if text.contains('\0') || (cfg!(windows) && text.contains(['\\', ':'])) {
            return Err("a way holds a sign that no name has");
        }
        let is_name = |name: &str| !matches!(name, "" | "." | "..");
        if !text.is_empty() && !text.split('/').all(is_name) {
            return Err("a way does not go from name to name");
        }
        if text.split('/').any(is_of_git) {
            return Err("a way leads into Git's own folder");
        }
        Ok(Self(text.to_owned()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for Way {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        Self::parse(&String::deserialize(deserializer)?).map_err(D::Error::custom)
    }
}

/// Whether a file or a folder of that name is Git's own, also as the disk of a Mac reads names: without telling capitals
/// apart, and past signs that nobody sees.
pub(crate) fn is_of_git(name: &str) -> bool {
    let is_unseen = |sign: &char| matches!(sign, '\u{200c}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{206a}'..='\u{206f}' | '\u{feff}');
    (name.chars().filter(|sign| !is_unseen(sign)))
        .map(|sign| sign.to_ascii_lowercase())
        .eq(".git".chars())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_take_a_way_within_the_codebase() {
        for way in [
            "",
            "src",
            "src/main.rs",
            ".github/workflows/a b.yml",
            ".gitignore",
            "...",
            "ü/😀",
        ] {
            assert_eq!(Way::parse(way).expect("it is a way").as_str(), way);
        }
    }

    #[test]
    fn should_refuse_a_way_that_leads_elsewhere() {
        for other in [
            "/",
            "/etc/passwd",
            "..",
            "src/../../secret",
            "src/..",
            "./src",
            "src//main.rs",
            "src/",
            "a\0b",
            ".git/config",
            ".GIT/hooks/pre-commit",
            "vendor/.git",
            ".g\u{200c}it/config",
        ] {
            assert!(Way::parse(other).is_err(), "{other:?}");
        }
        assert!(Way::parse(&"a".repeat(LONGEST + 1)).is_err());
    }
}
