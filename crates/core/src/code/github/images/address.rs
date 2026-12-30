use serde::de::Error;
use serde::{Deserialize, Deserializer};
use url::{Host, Url};

use crate::foundation::values::GitHubRepository;

/// The longest address of an image, in bytes.
const LONGEST: usize = 2_000;

/// Where an image is, as a text says it, which can be anywhere.
#[derive(Debug)]
pub struct WrittenAddress(String);

impl<'de> Deserialize<'de> for WrittenAddress {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        let text = String::deserialize(deserializer)?;
        if text.len() > LONGEST {
            return Err(D::Error::custom("the address is too long"));
        }
        Ok(Self(text))
    }
}

/// Where an image is on GitHub's own servers, as `gh` is asked for it. It is made here of the parts that an address may
/// have, and holds nothing else of one that somebody wrote.
#[derive(Debug, PartialEq, Eq)]
pub(super) struct ImageAddress(String);

impl ImageAddress {
    /// The one that `text` leads to: a file that somebody dropped into a text on GitHub, or one of `repository` itself.
    pub(super) fn of(written: &WrittenAddress, repository: &GitHubRepository) -> Option<Self> {
        let url = Url::parse(&written.0).ok()?;
        let is_plain = url.scheme() == "https"
            && url.username().is_empty()
            && url.password().is_none()
            && url.port().is_none()
            && url.fragment().is_none();
        let Some(Host::Domain(host)) = url.host().filter(|_| is_plain) else {
            return None;
        };
        let parts: Vec<_> = url.path_segments()?.collect();
        let is_own = |owner: &str, name: &str| {
            owner.eq_ignore_ascii_case(repository.owner())
                && name.eq_ignore_ascii_case(repository.name())
        };
        let address = match (host, url.query(), parts.as_slice()) {
            ("github.com", None, ["user-attachments", "assets", id]) if is_uuid(id) => {
                format!("https://github.com/user-attachments/assets/{id}")
            }
            // What was dropped into a text before 2024.
            ("github.com", None, [owner, name, "assets", person, id])
                if is_own(owner, name) && is_number(person) && is_uuid(id) =>
            {
                format!("https://github.com/{repository}/assets/{person}/{id}")
            }
            ("user-images.githubusercontent.com", None, [person, file])
                if is_number(person) && is_name(file) =>
            {
                format!("https://user-images.githubusercontent.com/{person}/{file}")
            }
            ("github.com", None | Some("raw=true"), [owner, name, "blob" | "raw", way @ ..])
            | ("raw.githubusercontent.com", None, [owner, name, way @ ..])
                if is_own(owner, name) =>
            {
                file_of(repository, way)?
            }
            _ => return None,
        };
        Some(Self(address))
    }

    pub(super) fn as_str(&self) -> &str {
        &self.0
    }
}

/// Where GitHub's REST gives a file: `way` is a branch, a tag or a commit, and then the names that lead to the file.
fn file_of(repository: &GitHubRepository, way: &[&str]) -> Option<String> {
    let (at, names) = match way {
        ["refs", "heads" | "tags", at, names @ ..] | [at, names @ ..] => (at, names),
        [] => return None,
    };
    let is_file = !names.is_empty() && names.iter().all(|name| is_part(name));
    (is_name(at) && is_file).then(|| {
        let names = names.join("/");
        format!("repos/{repository}/contents/{names}?ref={at}")
    })
}

/// Whether it is one name of a way, as an address writes it. One that hides the end of a name in itself is none, and neither
/// is one with a colon, which `gh` would read as something to fill in.
fn is_part(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    !name.is_empty()
        && !["%2f", "%5c", "%00", ":", "%3a"]
            .iter()
            .any(|sign| name.contains(sign))
}

fn is_name(text: &str) -> bool {
    let is_sign = |sign: u8| sign.is_ascii_alphanumeric() || matches!(sign, b'.' | b'_' | b'-');
    !text.is_empty() && text.bytes().all(is_sign)
}

fn is_number(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|sign| sign.is_ascii_digit())
}

fn is_uuid(text: &str) -> bool {
    let is_part = |(part, length): (&str, usize)| {
        part.len() == length && part.bytes().all(|sign| sign.is_ascii_hexdigit())
    };
    let parts = text.split('-');
    parts.clone().count() == 5 && parts.zip([8, 4, 4, 4, 12]).all(is_part)
}

#[cfg(test)]
mod tests {
    use super::*;

    const ID: &str = "0a1b2c3d-1111-2222-3333-444455556666";

    fn shop() -> GitHubRepository {
        GitHubRepository::parse("acme/shop").unwrap()
    }

    #[test]
    fn should_lead_to_an_image_on_the_servers_of_github() {
        for (written, is) in [
            (
                format!("https://github.com/user-attachments/assets/{ID}"),
                format!("https://github.com/user-attachments/assets/{ID}"),
            ),
            (
                format!("https://github.com/Acme/Shop/assets/123/{ID}"),
                format!("https://github.com/acme/shop/assets/123/{ID}"),
            ),
            (
                format!("https://user-images.githubusercontent.com/12/34-{ID}.png"),
                format!("https://user-images.githubusercontent.com/12/34-{ID}.png"),
            ),
            (
                "https://github.com/acme/shop/blob/main/docs/a b.png?raw=true".into(),
                "repos/acme/shop/contents/docs/a%20b.png?ref=main".into(),
            ),
            (
                "https://github.com/acme/shop/raw/v1.2/logo.png".into(),
                "repos/acme/shop/contents/logo.png?ref=v1.2".into(),
            ),
            (
                "https://raw.githubusercontent.com/acme/shop/refs/heads/main/logo.png".into(),
                "repos/acme/shop/contents/logo.png?ref=main".into(),
            ),
        ] {
            let address = ImageAddress::of(&WrittenAddress(written), &shop());
            assert_eq!(address.as_ref().map(ImageAddress::as_str), Some(&*is));
        }
    }

    #[test]
    fn should_refuse_every_other_address() {
        for other in [
            "",
            "logo.png",
            "/acme/shop/raw/main/logo.png",
            "data:image/png;base64,AAAA",
            "file:///etc/passwd",
            "https://example.com/logo.png",
            "https://camo.githubusercontent.com/aa/bb",
            "https://avatars.githubusercontent.com/u/1",
            "https://img.shields.io/badge/a-b-green",
            &format!("http://github.com/user-attachments/assets/{ID}"),
            &format!("https://github.com:8443/user-attachments/assets/{ID}"),
            &format!("https://me@github.com/user-attachments/assets/{ID}"),
            &format!("https://github.com.example.com/user-attachments/assets/{ID}"),
            &format!("https://api.github.com/user-attachments/assets/{ID}"),
            &format!("https://github.com/user-attachments/assets/{ID}?to=example.com"),
            &format!("https://github.com/user-attachments/assets/{ID}#a"),
            &format!("https://github.com/user-attachments/assets/{ID}/more"),
            "https://github.com/user-attachments/assets/not-an-id",
            "https://github.com/user-attachments/assets/../../logout",
            &format!("https://github.com/other/shop/assets/123/{ID}"),
            "https://user-images.githubusercontent.com/12/a%2Fb.png",
            "https://github.com/other/shop/raw/main/logo.png",
            "https://raw.githubusercontent.com/acme/other/main/logo.png",
            "https://raw.githubusercontent.com/acme/shop/main/logo.png?token=a",
            "https://github.com/acme/shop/raw/main",
            "https://github.com/acme/shop/raw/main/",
            "https://github.com/acme/shop/raw/a%26b/logo.png",
            "https://github.com/acme/shop/raw/main/a%2f..%2f..%2fissues",
            "https://github.com/acme/shop/raw/main/:owner/logo.png",
            "https://github.com/acme/shop/raw/main/../../../../user",
            "https://github.com/acme/shop/issues/7",
        ] {
            let written = WrittenAddress(other.to_owned());
            assert_eq!(ImageAddress::of(&written, &shop()), None, "{other}");
        }
    }
}
