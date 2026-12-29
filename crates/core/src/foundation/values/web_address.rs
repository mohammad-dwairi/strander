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
        let url = Url::parse(text).ok()?;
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
}
