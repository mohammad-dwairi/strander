use serde::de::Error;
use serde::{Deserialize, Deserializer, Serialize};

/// The hash that names a commit, whole.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
pub struct CommitId(String);

impl CommitId {
    /// The commit that `text` names, or nothing when that is no whole hash.
    pub fn parse(text: &str) -> Option<Self> {
        // SHA-1 or SHA-256.
        let is_one = matches!(text.len(), 40 | 64)
            && (text.bytes()).all(|sign| matches!(sign, b'0'..=b'9' | b'a'..=b'f'));
        is_one.then(|| Self(text.to_owned()))
    }

    /// Git's empty folder, which has the same hash everywhere. The first commit of all is compared with that.
    pub(crate) fn nothing() -> Self {
        Self("4b825dc642cb6eb9a060e54bf8d69288fbee4904".to_owned())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl<'de> Deserialize<'de> for CommitId {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        Self::parse(&text).ok_or_else(|| D::Error::custom("this is no hash of a commit"))
    }
}
