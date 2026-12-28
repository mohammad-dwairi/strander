//! What a page of HTML becomes when it is drawn: one file that has everything in it and reaches nothing. An AI app wrote it,
//! so whoever serves it sends [`POLICY`] and [`HEADERS`] with it, and draws it in a frame that is sealed as well.

use std::borrow::Cow;
use std::fmt::Write;
use std::sync::LazyLock;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;
use regex::{Captures, Regex};

/// What a page may do: have styles, pictures and fonts of its own. It runs no code, reaches no network, sends no form and
/// opens nothing, also when it is loaded on its own.
pub const POLICY: &str = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'; webrtc 'block'; sandbox";

/// What else is said with every page. No name of a server that is written in one is looked up.
pub const HEADERS: [(&str, &str); 4] = [
    ("Content-Type", "text/html; charset=utf-8"),
    ("X-DNS-Prefetch-Control", "off"),
    ("X-Content-Type-Options", "nosniff"),
    ("Referrer-Policy", "no-referrer"),
];

/// The colours of Strander, by the names that they have in the app.
const TOKENS: &str = include_str!("../../../src/styles/tokens.css");
const STYLE: &str = include_str!("pages/page.css");

/// The typefaces of Strander, as they are in the packages that the page of the app has them from.
const FONTS: [(&str, u16, &[u8]); 3] = [
    (
        "Inter",
        400,
        include_bytes!("pages/inter-latin-400-normal.woff2"),
    ),
    (
        "Inter",
        600,
        include_bytes!("pages/inter-latin-600-normal.woff2"),
    ),
    (
        "Bricolage Grotesque",
        700,
        include_bytes!("pages/bricolage-grotesque-latin-700-normal.woff2"),
    ),
];

/// All of the above, once.
static LOOK: LazyLock<String> = LazyLock::new(|| {
    let mut look = String::new();
    for (family, weight, font) in FONTS {
        let _ = writeln!(
            look,
            "@font-face{{font-family:\"{family}\";font-weight:{weight};src:url(data:font/woff2;base64,{}) format(\"woff2\")}}",
            STANDARD.encode(font)
        );
    }
    look + TOKENS + STYLE
});

/// What a page looks like around what it says.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Look<'l> {
    pub is_light: bool,
    /// The colour of the project that it is in, as the page of the app writes it.
    pub project: Option<&'l str>,
}

/// The whole file for what somebody wrote of a page. It takes a part of a page and a whole one: a parser of HTML leaves out a
/// second beginning, and what stands in it goes on to count.
///
/// Two elements act on the network where no policy holds them: `link`, which connects to a server ahead of time, and `meta`,
/// which can turn the look-up of names on. A page needs neither, so both are elements that nobody knows.
#[must_use]
pub fn whole(html: &str, Look { is_light, project }: Look<'_>) -> String {
    static ACTING: LazyLock<Regex> =
        LazyLock::new(|| Regex::new("(?i)<(link|meta)").expect("the pattern is valid"));
    let theme = if is_light { "light" } else { "dark" };
    let project = project
        .filter(|name| name.bytes().all(|sign| sign.is_ascii_lowercase()))
        .map(|name| format!(" data-project=\"{name}\""))
        .unwrap_or_default();
    let html = ACTING.replace_all(html, "<x-$1");
    format!(
        "<!doctype html>\n<html lang=\"en\" data-theme=\"{theme}\"{project}>\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width\">\n<style>\n{}</style>\n</head>\n<body>\n{html}\n</body>\n</html>\n",
        *LOOK
    )
}

/// The words that somebody reads in a page, for the search: without its elements, its styles and its code.
#[must_use]
pub fn words(html: &str) -> String {
    static UNSEEN: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(
            r"(?is)<!--.*?-->|<style\b.*?</style\s*>|<script\b.*?</script\s*>|<title\b.*?</title\s*>|</?[a-z!][^>]*>",
        )
        .expect("the pattern is valid")
    });
    static SIGN: LazyLock<Regex> =
        LazyLock::new(|| Regex::new("&(#?[a-zA-Z0-9]+);").expect("the pattern is valid"));
    let text = UNSEEN.replace_all(html, " ");
    let text = SIGN.replace_all(&text, |found: &Captures<'_>| -> Cow<'static, str> {
        match &found[1] {
            "amp" => "&".into(),
            "lt" => "<".into(),
            "gt" => ">".into(),
            "quot" => "\"".into(),
            "apos" | "#39" => "'".into(),
            "nbsp" => " ".into(),
            _ => found[0].to_owned().into(),
        }
    });
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_have_everything_in_one_file() {
        let page = whole("<h1>Under 400 ms</h1>", Look::default());

        assert!(page.starts_with("<!doctype html>"));
        assert!(page.contains("<html lang=\"en\" data-theme=\"dark\">"));
        assert!(page.contains("--bg-panel:") && page.contains("url(data:font/woff2;base64,"));
        assert!(page.contains("<body>\n<h1>Under 400 ms</h1>"));
        let own = &page[..page.find("<h1>").unwrap()];
        for reaching in [
            "http:", "https:", "url(\"", "url(.", "@import", "<script", "<link",
        ] {
            assert!(!own.contains(reaching), "{reaching}");
        }
    }

    #[test]
    fn should_have_the_theme_and_the_colour_of_the_project() {
        let look = |project| Look {
            is_light: true,
            project,
        };

        assert!(
            whole("", look(Some("teal"))).contains("data-theme=\"light\" data-project=\"teal\">")
        );
        assert!(whole("", look(Some("x\" onload=\"y"))).contains("data-theme=\"light\">"));
    }

    #[test]
    fn should_leave_no_element_that_reaches_a_server_by_itself() {
        let page = whole(
            "<LINK rel=preconnect href=//a.example><meta http-equiv=refresh content=0><p>&lt;link></p>",
            Look::default(),
        );

        assert!(page.contains("<x-LINK rel=preconnect") && page.contains("<x-meta http-equiv"));
        assert!(page.contains("<p>&lt;link></p>"));
        assert_eq!(page.to_lowercase().matches("<link").count(), 0);
        assert_eq!(page.matches("<meta").count(), 2, "Strander's own");
    }

    #[test]
    fn should_give_the_words_that_are_read() {
        let html = "<!doctype html><title>T</title><style>p { color: red }</style><!-- no --><h1>Fish &amp; chips</h1>\n<p class=\"a\">Cost  <b>4&nbsp;€</b> &euro; 1 < 2</p><script>let x</script>";

        assert_eq!(words(html), "Fish & chips Cost 4 € &euro; 1 < 2");
    }
}
