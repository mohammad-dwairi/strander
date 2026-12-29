use encoding_rs::{Encoding, UTF_8};

use crate::foundation::values::turns_direction;

/// The most characters that are kept of a title, and of a summary.
const MOST: [usize; 2] = [200, 400];

/// The sides that a picture can have, in pixels: a smaller one is no picture of the page, and a larger one takes too much memory.
const LEAST_SIDE: u32 = 48;
const MOST_SIDE: u32 = 8000;
const MOST_PIXELS: u64 = 25_000_000;

/// What a page says of itself.
#[derive(Debug, Default, PartialEq, Eq)]
pub(super) struct Said {
    pub(super) title: Option<String>,
    pub(super) summary: Option<String>,
    /// Where its picture is, as it is written there.
    pub(super) picture: Option<String>,
}

/// The text of a page, by what its site or its own start says of how it is written.
pub(super) fn decode(bytes: &[u8], kind: &str) -> String {
    let start = String::from_utf8_lossy(&bytes[..bytes.len().min(1024)]).to_ascii_lowercase();
    let named = |text: &str| {
        let (_, rest) = text.split_once("charset=")?;
        let name = rest.trim_start_matches(['"', '\'']);
        let end = name.find(|sign: char| !sign.is_ascii_alphanumeric() && !"-_:.".contains(sign));
        Encoding::for_label(&name.as_bytes()[..end.unwrap_or(name.len())])
    };
    let encoding = named(kind).or_else(|| named(&start)).unwrap_or(UTF_8);
    encoding.decode(bytes).0.into_owned()
}

/// Reads what a page says for a preview, without building what it draws: nothing in it runs, and nothing that it names is asked.
pub(super) fn read(html: &str) -> Said {
    let mut title = None;
    let mut metas: Vec<(String, String)> = Vec::new();
    let mut rest = html;
    while let Some(at) = rest.find('<') {
        rest = &rest[at + 1..];
        if let Some(comment) = rest.strip_prefix("!--") {
            rest = comment.split_once("-->").map_or("", |(_, after)| after);
            continue;
        }
        let end = rest.find(|sign: char| !sign.is_ascii_alphanumeric());
        let name = rest[..end.unwrap_or(rest.len())].to_ascii_lowercase();
        match name.as_str() {
            "title" => {
                let (inner, after) = inside(rest, "title");
                title.get_or_insert_with(|| decoded(inner));
                rest = after;
            }
            // What stands in these is no part of the page, and a drawing has a title of its own.
            "script" | "style" | "svg" | "noscript" | "template" | "textarea" => {
                rest = inside(rest, &name).1;
            }
            "meta" => {
                let (attributes, after) = attributes(&rest["meta".len()..]);
                rest = after;
                let value = |wanted: &str| {
                    let found = attributes.iter().find(|(name, _)| name == wanted);
                    found.map(|(_, value)| value.clone())
                };
                if let (Some(name), Some(content)) = (
                    value("property").or_else(|| value("name")),
                    value("content"),
                ) {
                    metas.push((name.trim().to_ascii_lowercase(), content));
                }
            }
            _ => {}
        }
    }
    let meta = |names: &[&str]| {
        names.iter().find_map(|wanted| {
            let all = metas.iter().filter(|(name, _)| name == wanted);
            all.map(|(_, content)| content.as_str())
                .find(|content| !content.trim().is_empty())
        })
    };
    Said {
        title: meta(&["og:title", "twitter:title"])
            .and_then(|title| plain(title, MOST[0]))
            .or_else(|| plain(title.as_deref()?, MOST[0])),
        summary: meta(&["og:description", "twitter:description", "description"])
            .and_then(|summary| plain(summary, MOST[1])),
        picture: meta(&[
            "og:image:secure_url",
            "og:image",
            "og:image:url",
            "twitter:image",
        ])
        .map(|picture| picture.trim().to_owned()),
    }
}

/// What stands in an element whose name was just read, and what comes after it.
fn inside<'a>(rest: &'a str, name: &str) -> (&'a str, &'a str) {
    let Some(start) = rest.find('>') else {
        return ("", "");
    };
    let inner = &rest[start + 1..];
    let end = inner.match_indices("</").find(|(at, _)| {
        let closing = inner.as_bytes().get(at + 2..at + 2 + name.len());
        closing.is_some_and(|closing| closing.eq_ignore_ascii_case(name.as_bytes()))
    });
    end.map_or((inner, ""), |(at, _)| (&inner[..at], &inner[at + 2..]))
}

/// The attributes of an element, the names in small letters, and what comes after it.
fn attributes(mut rest: &str) -> (Vec<(String, String)>, &str) {
    let mut all = Vec::new();
    loop {
        rest = rest.trim_start_matches(|sign: char| sign.is_ascii_whitespace() || sign == '/');
        if rest.is_empty() {
            return (all, "");
        }
        if let Some(after) = rest.strip_prefix('>') {
            return (all, after);
        }
        // A name has one sign at least, so that this comes to an end.
        let is_end = |sign: char| sign.is_ascii_whitespace() || matches!(sign, '=' | '>' | '/');
        let first = rest.chars().next().map_or(0, char::len_utf8);
        let end = rest[first..]
            .find(is_end)
            .map_or(rest.len(), |at| at + first);
        let name = rest[..end].to_ascii_lowercase();
        rest = rest[end..].trim_start();
        let Some(after) = rest.strip_prefix('=') else {
            all.push((name, String::new()));
            continue;
        };
        rest = after.trim_start();
        let quote = rest
            .chars()
            .next()
            .filter(|sign| matches!(sign, '"' | '\''));
        let value = if let Some(quote) = quote {
            let (value, after) = rest[1..].split_once(quote).unwrap_or((&rest[1..], ""));
            rest = after;
            value
        } else {
            let end = rest.find(|sign: char| sign.is_ascii_whitespace() || sign == '>');
            let (value, after) = rest.split_at(end.unwrap_or(rest.len()));
            rest = after;
            value
        };
        all.push((name, decoded(value)));
    }
}

/// A text of HTML with the signs that it names. A name that is not known stays as it is written.
fn decoded(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(at) = rest.find('&') {
        out.push_str(&rest[..at]);
        rest = &rest[at..];
        // No name is longer.
        let end = rest.bytes().take(12).position(|byte| byte == b';');
        let sign = end.and_then(|end| Some((named(&rest[1..end])?, end)));
        if let Some((sign, end)) = sign {
            out.push(sign);
            rest = &rest[end + 1..];
        } else {
            out.push('&');
            rest = &rest[1..];
        }
    }
    out + rest
}

fn named(name: &str) -> Option<char> {
    if let Some(number) = name.strip_prefix('#') {
        let code = match number.strip_prefix(['x', 'X']) {
            Some(hex) => u32::from_str_radix(hex, 16),
            None => number.parse(),
        };
        return code.ok().and_then(char::from_u32);
    }
    Some(match name {
        "amp" => '&',
        "lt" => '<',
        "gt" => '>',
        "quot" => '"',
        "apos" => '\'',
        "nbsp" => ' ',
        "ndash" => '–',
        "mdash" => '—',
        "hellip" => '…',
        "lsquo" => '‘',
        "rsquo" => '’',
        "ldquo" => '“',
        "rdquo" => '”',
        "laquo" => '«',
        "raquo" => '»',
        "middot" => '·',
        "bull" => '•',
        "copy" => '©',
        "reg" => '®',
        "trade" => '™',
        "eacute" => 'é',
        "auml" => 'ä',
        "ouml" => 'ö',
        "uuml" => 'ü',
        "szlig" => 'ß',
        _ => return None,
    })
}

/// One line without what nobody sees, or nothing when none is left or its signs could not be read.
fn plain(text: &str, most: usize) -> Option<String> {
    if text.contains('\u{fffd}') {
        return None;
    }
    let words: Vec<_> = text.split_whitespace().collect();
    let line = words.join(" ");
    let signs: Vec<_> = (line.chars())
        .filter(|sign| !sign.is_control() && !turns_direction(*sign))
        .take(most + 1)
        .collect();
    if signs.len() <= most {
        return (!signs.is_empty()).then(|| signs.iter().collect());
    }
    let cut: String = signs[..most - 1].iter().collect();
    Some(format!("{}…", cut.trim_end()))
}

/// Whether these are the bytes of a picture that the page can draw, by its first signs and its size, whatever the site calls it.
pub(super) fn is_picture(bytes: &[u8]) -> bool {
    size_of(bytes).is_some_and(|(width, height)| {
        let is_side = |side: u32| (LEAST_SIDE..=MOST_SIDE).contains(&side);
        is_side(width) && is_side(height) && u64::from(width) * u64::from(height) <= MOST_PIXELS
    })
}

/// The width and the height that a PNG, a GIF, a WebP or a JPEG says it has.
fn size_of(bytes: &[u8]) -> Option<(u32, u32)> {
    let number = |at: usize, length: usize| {
        let part = bytes.get(at..at + length)?;
        Some(
            part.iter()
                .fold(0, |all, byte| (all << 8) | u32::from(*byte)),
        )
    };
    let turned = |at: usize, length: usize| {
        let part = bytes.get(at..at + length)?;
        Some(
            part.iter()
                .rev()
                .fold(0, |all, byte| (all << 8) | u32::from(*byte)),
        )
    };
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Some((number(16, 4)?, number(20, 4)?));
    }
    if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        return Some((turned(6, 2)?, turned(8, 2)?));
    }
    if bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP") {
        return match bytes.get(12..16)? {
            b"VP8X" => Some((turned(24, 3)? + 1, turned(27, 3)? + 1)),
            b"VP8L" => {
                let both = turned(21, 4)?;
                Some(((both & 0x3fff) + 1, ((both >> 14) & 0x3fff) + 1))
            }
            b"VP8 " => Some((turned(26, 2)? & 0x3fff, turned(28, 2)? & 0x3fff)),
            _ => None,
        };
    }
    if !bytes.starts_with(&[0xff, 0xd8, 0xff]) {
        return None;
    }
    let mut at = 2;
    loop {
        if number(at, 1)? != 0xff {
            return None;
        }
        match number(at + 1, 1)? {
            // One sign more between two parts.
            0xff => at += 1,
            0xc0..=0xc3 | 0xc5..=0xc7 | 0xc9..=0xcb | 0xcd..=0xcf => {
                return Some((number(at + 7, 2)?, number(at + 5, 2)?));
            }
            _ => at += 2 + usize::try_from(number(at + 2, 2)?).ok()?.max(2),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn said(title: &str, summary: &str, picture: &str) -> Said {
        let some = |text: &str| (!text.is_empty()).then(|| text.to_owned());
        Said {
            title: some(title),
            summary: some(summary),
            picture: some(picture),
        }
    }

    #[test]
    fn should_read_what_a_page_says_of_itself() {
        for (html, is) in [
            (
                "<title>\n Raft &amp; friends </title>",
                said("Raft & friends", "", ""),
            ),
            (
                r#"<TITLE>Old</TITLE><META CONTENT='New' PROPERTY='og:title'/><meta name=Description content=Short>"#,
                said("New", "Short", ""),
            ),
            (
                r#"<meta name="description" content="Plain"><meta property="og:description" content="Best &#8211; &#x1F389;">
                <meta property="og:image" content=" /a.png?b=1&amp;c=2 "><meta property="og:image" content="/b.png">"#,
                said("", "Best – 🎉", "/a.png?b=1&c=2"),
            ),
            (
                "<!-- <title>No</title> --><script>'<title>No</title>'</script><svg><title>No</title></svg><title>Yes</title>",
                said("Yes", "", ""),
            ),
            (
                r#"<meta property="og:title" content=""><title>Raft</title>"#,
                said("Raft", "", ""),
            ),
            ("<title>a\u{202e}b</title>", said("ab", "", "")),
            (
                "<title>&unknown; & &</title>",
                said("&unknown; & &", "", ""),
            ),
        ] {
            assert_eq!(read(html), is, "{html}");
        }
    }

    #[test]
    fn should_come_to_an_end_with_what_is_cut_off_or_broken() {
        for html in [
            "",
            "<",
            "<title",
            "<title>",
            "<title>Raft",
            "<!--",
            "<meta",
            "<meta =",
            "<meta a=",
            "<meta a='",
            "<meta '\"=>",
            "<meta é=ü content",
            "<script>",
            "</",
            "<🎉>",
            "&",
            "<title>&#xffffffffff;&#99999999;</title>",
        ] {
            read(html);
        }
        assert_eq!(read("<title>Raft").title.as_deref(), Some("Raft"));
    }

    #[test]
    fn should_cut_what_is_long() {
        let title = read(&format!("<title>{}</title>", "é".repeat(1000)))
            .title
            .unwrap();
        assert_eq!(title.chars().count(), 200);
        assert!(title.ends_with('…'));
    }

    #[test]
    fn should_read_the_signs_of_other_languages() {
        let latin = b"<meta charset=\"iso-8859-1\"><title>Caf\xe9</title>";
        assert_eq!(
            read(&decode(latin, "text/html")).title.as_deref(),
            Some("Café")
        );
        let japanese = b"<title>\x93\xfa\x96{</title>";
        let title = read(&decode(japanese, "text/html; charset=shift_jis")).title;
        assert_eq!(title.as_deref(), Some("日本"));
        assert_eq!(read(&decode(latin, "text/html; charset=utf-8")).title, None);
    }

    #[test]
    fn should_know_a_picture_by_what_it_is() {
        let png = |width: u32, height: u32| {
            let sides = [width.to_be_bytes(), height.to_be_bytes()].concat();
            [b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR".as_slice(), &sides].concat()
        };
        let jpeg = b"\xff\xd8\xff\xe0\0\x04ab\xff\xff\xc2\0\x11\x08\x01\0\x02\0";
        assert_eq!(size_of(jpeg), Some((512, 256)));
        assert_eq!(size_of(b"GIF89a\0\x02\0\x01"), Some((512, 256)));
        let webp = b"RIFF\0\0\0\0WEBPVP8X\x0a\0\0\0\0\0\0\0\xff\x01\0\xff\0\0";
        assert_eq!(size_of(webp), Some((512, 256)));
        let webp = b"RIFF\0\0\0\0WEBPVP8 \0\0\0\0\0\0\0\x9d\x01\x2a\0\x02\0\x01";
        assert_eq!(size_of(webp), Some((512, 256)));

        assert!(is_picture(&png(1200, 630)));
        for none in [png(1, 1), png(8001, 100), png(7000, 7000), png(0, 0)] {
            assert!(!is_picture(&none));
        }
        for none in [
            &b""[..],
            b"<svg/>",
            b"\xff\xd8\xff",
            b"\xff\xd8\xff\xe0\0\0",
            b"RIFF",
        ] {
            assert!(!is_picture(none));
        }
    }
}
