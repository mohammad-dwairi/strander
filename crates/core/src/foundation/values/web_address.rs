use std::fmt;

use serde::de::Error as _;
use serde::{Deserialize, Deserializer};
use url::Url;

/// The longest address, in bytes.
const LONGEST: usize = 8192;

/// The address of a page of the web, such as `https://example.com/a?b=c`, spelled out in full. It never has a user name or a
/// password, whose start can read like another site.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WebAddress(Url);

impl WebAddress {
    /// The address that `text` is, when it is one of the web.
    pub fn parse(text: &str) -> Option<Self> {
        Self::check(Url::parse(text).ok()?)
    }

    /// The address that a page at this one means by `written`, which can leave out what both have.
    pub fn join(&self, written: &str) -> Option<Self> {
        Self::check(self.0.join(written).ok()?)
    }

    fn check(url: Url) -> Option<Self> {
        let is_one = matches!(url.scheme(), "http" | "https")
            && url.host_str().is_some_and(|host| !host.is_empty())
            && url.username().is_empty()
            && url.password().is_none()
            && url.as_str().len() <= LONGEST;
        is_one.then_some(Self(url))
    }

    pub fn as_str(&self) -> &str {
        self.0.as_str()
    }

    /// What its site is asked for, which never gets to know the part of the page.
    pub(crate) fn without_part(&self) -> String {
        let mut url = self.0.clone();
        url.set_fragment(None);
        url.into()
    }

    pub(crate) fn host(&self) -> &str {
        self.0.host_str().unwrap_or_default()
    }

    pub(crate) fn path(&self) -> &str {
        self.0.path()
    }
}

impl fmt::Display for WebAddress {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(self.as_str())
    }
}

impl<'de> Deserialize<'de> for WebAddress {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        Self::parse(&text).ok_or_else(|| D::Error::custom("this is no address of the web"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_take_an_address_of_the_web_alone() {
        for (written, is) in [
            ("https://example.com", "https://example.com/"),
            ("HTTP://Example.com:80/a b", "http://example.com/a%20b"),
            (
                "https://bücher.example/#x",
                "https://xn--bcher-kva.example/#x",
            ),
        ] {
            assert_eq!(WebAddress::parse(written).unwrap().as_str(), is);
        }
        for refused in [
            "",
            "example.com",
            "-a",
            "/etc/passwd",
            "file:///etc/passwd",
            "javascript:alert(1)",
            "strander://item/1",
            "https://",
            "https://user@example.com",
            "https://:secret@example.com",
            &format!("https://example.com/{}", "a".repeat(LONGEST)),
        ] {
            assert_eq!(WebAddress::parse(refused), None, "{refused}");
        }
    }

    #[test]
    fn should_join_what_a_page_names_and_refuse_what_is_not_of_the_web() {
        let page = WebAddress::parse("https://example.com/a/b?c#d").unwrap();
        let join = |written| page.join(written).map(|address| address.to_string());

        assert_eq!(
            join("x.png").as_deref(),
            Some("https://example.com/a/x.png")
        );
        assert_eq!(
            join("//cdn.example/x").as_deref(),
            Some("https://cdn.example/x")
        );
        assert_eq!(join("data:image/png;base64,AA"), None);
        assert_eq!(join("file:///etc/passwd"), None);
        assert_eq!(page.without_part(), "https://example.com/a/b?c");
    }
}
