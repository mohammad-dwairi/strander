//! What keeps a page from reaching anything: the policy that it is served with, and the elements that no policy holds.

use std::borrow::Cow;
use std::sync::LazyLock;

use regex::{Captures, Regex};

use super::look::{Look, file};

/// What a page may do: have styles, pictures and fonts of its own. It runs no code, reaches no network, sends no form and
/// opens nothing, also when it is loaded on its own.
pub const POLICY: &str = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'; webrtc 'block'; sandbox";

/// The same for a page whose code the person runs, in a view of its own: `src-tauri/src/html_pages/run`. The code can change what the
/// page shows and nothing else. It has no origin, so nothing is kept for it, and it still has no address to ask.
///
/// This alone does not seal it: WebKit connects to a server ahead of time for a `link` that code makes, whatever is said
/// here. So the view refuses every load by itself too.
pub const RUNNING_POLICY: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'; webrtc 'block'; sandbox allow-scripts";

/// The same for a file that leaves Strander, which says it itself. A frame in it holds to it too.
pub(super) const SAVED_POLICY: &str = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'";

/// What else is said with every page. No name of a server that is written in one is looked up.
pub const HEADERS: [(&str, &str); 4] = [
    ("Content-Type", "text/html; charset=utf-8"),
    ("X-DNS-Prefetch-Control", "off"),
    ("X-Content-Type-Options", "nosniff"),
    ("Referrer-Policy", "no-referrer"),
];

/// The whole file for what somebody wrote of a page. It takes a part of a page and a whole one: a parser of HTML leaves out a
/// second beginning, and what stands in it goes on to count.
///
/// Two elements act on the network where no policy holds them: `link`, which connects to a server ahead of time, and `meta`,
/// which can turn the look-up of names on. A page needs neither, so both are elements that nobody knows. A link that is
/// pressed can connect too, although it leads nowhere, so only those to a place in the page are left.
#[must_use]
pub fn whole(html: &str, look: Look<'_>) -> String {
    file(&unlinked(&harmless(html)), look, "")
}

/// Such a file for the view in which its code runs. The code can make any link again, so none is taken out: the view itself
/// has to hold them all.
#[must_use]
pub fn running(html: &str, look: Look<'_>) -> String {
    file(&harmless(html), look, "")
}

pub(super) fn escaped(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

pub(super) fn harmless(html: &str) -> Cow<'_, str> {
    static ACTING: LazyLock<Regex> =
        LazyLock::new(|| Regex::new("(?i)<(link|meta)").expect("the pattern is valid"));
    ACTING.replace_all(html, "<x-$1")
}

/// Takes from a page what leads out of it: each address but `#place` and `data:`, `target`, and `srcdoc`, in which all of this
/// could be written in other signs. An SVG can give an element its address later, so nothing of the kind is animated either.
///
/// It does not know where an element begins, which only a whole parser would. So it writes the "=" after such a name as
/// `&#61;`. In an element that ends the name, which nobody knows then, and in a text or a value it is the same sign as before.
fn unlinked(html: &str) -> Cow<'_, str> {
    static LEADING: LazyLock<Regex> = LazyLock::new(|| {
        Regex::new(r#"(?i)[\s/"':](target|srcdoc|href|attributename)\s*="#)
            .expect("the pattern is valid")
    });
    LEADING.replace_all(html, |found: &Captures<'_>| {
        // What follows is only looked at: it can be a whole element, when this is not what it seems.
        let stays = stays(
            &found[1],
            &html[found.get(0).expect("it was found").end()..],
        );
        let before = found[0].trim_end_matches('=');
        format!("{before}{}", if stays { "=" } else { "&#61;" })
    })
}

/// Whether an attribute of [`unlinked`] leads nowhere with the value that begins there.
fn stays(name: &str, value: &str) -> bool {
    let value = value.trim_start();
    let quote = value
        .chars()
        .next()
        .filter(|sign| matches!(sign, '"' | '\''));
    let value = &value[quote.map_or(0, char::len_utf8)..];
    if name.eq_ignore_ascii_case("href") {
        let scheme = value.as_bytes().get(..5);
        return value.starts_with('#')
            || scheme.is_some_and(|scheme| scheme.eq_ignore_ascii_case(b"data:"));
    }
    if !name.eq_ignore_ascii_case("attributename") {
        return false;
    }
    let end = value.find(|sign: char| !sign.is_ascii_alphanumeric() && sign != '-');
    let (animated, after) = value.split_at(end.unwrap_or(value.len()));
    !animated.eq_ignore_ascii_case("href")
        && match quote {
            Some(quote) => after.starts_with(quote),
            None => after.starts_with([' ', '>']),
        }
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
    fn should_leave_no_link_that_leads_out_of_the_page() {
        let out = [
            r#"<a href="https://a.example" target="_blank">"#,
            "<A\nHREF = https://a.example>",
            r#"<a class="x"href='//a.example'>"#,
            "<a/href=https://a.example/target=_blank>",
            r#"<p title=" href='#"><a href="https://a.example">'"#,
            r#"<area href=" https://a.example"><base target=_blank>"#,
            r##"<svg><a xlink:href="https://a.example"><set attributeName=" href" to="//a.example"/>"##,
            r#"<svg><animate attributeName="hre&#102;" values="//a.example"/>"#,
            "<iframe srcdoc='&lt;a h&#114;ef=//a.example>'>",
            r##"<a href='"#' href="https://a.example">"##,
        ];
        let leading =
            Regex::new(r#"(?i)[\s/"':](href|target|srcdoc|attributename)\s*=\s*["']?[^"'#]"#)
                .unwrap();
        for html in out {
            let page = unlinked(html);
            assert!(!leading.is_match(&page), "{page}");
        }
    }

    #[test]
    fn should_leave_a_page_as_it_was_written_beside_its_links() {
        for html in [
            r##"<a href="#prices">Prices</a><a HREF=#end>End</a>"##,
            r##"<svg><use href="#arrow"/><image href="data:image/png;base64,AA=="/><animate attributeName="stroke-width" to="4"/></svg>"##,
            r##"<style>a[target="_blank"], a[href="x"] { color: red }</style><p data-target="4" data-href=x>"##,
        ] {
            assert_eq!(unlinked(html), html);
        }
        // Text is read as before: a sign that is written out is the same one.
        assert_eq!(
            unlinked("<p>The target = 400 ms</p>"),
            "<p>The target &#61; 400 ms</p>"
        );
        assert!(
            whole("<a href=//a.example>", Look::default()).contains("<a href&#61;//a.example>")
        );
    }
}
