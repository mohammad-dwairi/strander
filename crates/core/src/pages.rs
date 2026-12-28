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

/// The same for a page whose code the person runs, in a view of its own: `src-tauri/src/html_pages/run`. The code can change what the
/// page shows and nothing else. It has no origin, so nothing is kept for it, and it still has no address to ask.
///
/// This alone does not seal it: WebKit connects to a server ahead of time for a `link` that code makes, whatever is said
/// here. So the view refuses every load by itself too.
pub const RUNNING_POLICY: &str = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'; webrtc 'block'; sandbox allow-scripts";

/// The same for a file that leaves Strander, which says it itself. A frame in it holds to it too.
const SAVED_POLICY: &str = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'";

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
/// The colours of code, which a copy of a document can have in it.
const CODE: &str = include_str!("../../../src/styles/codeThemes.css");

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

/// Such a file to keep or to send to somebody, in the light theme, as on paper. It has its own policy in it.
#[must_use]
pub fn saved(title: &str, html: &str, project: Option<&str>) -> String {
    saved_with(title, &harmless(html), project, "")
}

/// The frame of a page in what the window drew of a document.
static FRAME: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new("(?s)<iframe [^>]*?src=\"page://localhost/([^/\"]+)/([^/\"]+)/([^/\"?]+)[^\"]*\"[^>]*></iframe>")
        .expect("the pattern is valid")
});

/// The pages of HTML that stand in a copy, each by its workspace, its project or "-", and its id.
#[must_use]
pub fn pages_in(drawn: &str) -> Vec<[String; 3]> {
    (FRAME.captures_iter(drawn))
        .map(|found| [1, 2, 3].map(|at| found[at].to_owned()))
        .collect()
}

/// The file of a document: `drawn` is what the window drew of it and `style` the rules for that. Each page of HTML in it
/// is put into its frame, by what `read` gives for its id, so that the file has everything in it.
#[must_use]
pub fn document(
    title: &str,
    drawn: &str,
    style: &str,
    project: Option<&str>,
    read: impl Fn(&str) -> Option<String>,
) -> String {
    let look = Look {
        is_light: true,
        project,
    };
    let drawn = harmless(drawn);
    let drawn = FRAME.replace_all(&drawn, |found: &Captures<'_>| {
        let page = read(&found[3]).map_or_else(String::new, |html| escaped(&whole(&html, look)));
        format!(
            "<iframe sandbox=\"\" style=\"display:block;width:100%;height:100%;border:0\" srcdoc=\"{page}\"></iframe>"
        )
    });
    // No rule has this sign in it, and with it one could end the styles.
    let style = format!("{CODE}{}", style.replace('<', ""));
    saved_with(title, &drawn, project, &style)
}

fn saved_with(title: &str, html: &str, project: Option<&str>, style: &str) -> String {
    let head = format!(
        "<meta http-equiv=\"Content-Security-Policy\" content=\"{SAVED_POLICY}\">\n<title>{}</title>\n<style>\n:where(body){{margin:0 auto}}\n{style}</style>\n",
        escaped(title)
    );
    let look = Look {
        is_light: true,
        project,
    };
    file(html, look, &head)
}

fn escaped(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn harmless(html: &str) -> Cow<'_, str> {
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

fn file(html: &str, Look { is_light, project }: Look<'_>, head: &str) -> String {
    let theme = if is_light { "light" } else { "dark" };
    let project = project
        .filter(|name| name.bytes().all(|sign| sign.is_ascii_lowercase()))
        .map(|name| format!(" data-project=\"{name}\""))
        .unwrap_or_default();
    format!(
        "<!doctype html>\n<html lang=\"en\" data-theme=\"{theme}\"{project}>\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width\">\n<style>\n{}</style>\n{head}</head>\n<body>\n{html}\n</body>\n</html>\n",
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

/// A name for the file of something that a person gave a name, with what every disk takes, such as `Load test.html`.
#[must_use]
pub fn file_name(title: &str, ending: &str) -> String {
    let name: String = (title.chars())
        .map(|sign| match sign {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '-',
            sign if sign.is_control() => ' ',
            sign => sign,
        })
        .filter(|sign| !matches!(sign, '\u{200e}' | '\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}'))
        .take(100)
        .collect();
    let name = name.trim().trim_start_matches('.').trim();
    let name = if name.is_empty() { "Copy" } else { name };
    format!("{name}.{ending}")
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

    #[test]
    fn should_give_the_words_that_are_read() {
        let html = "<!doctype html><title>T</title><style>p { color: red }</style><!-- no --><h1>Fish &amp; chips</h1>\n<p class=\"a\">Cost  <b>4&nbsp;€</b> &euro; 1 < 2</p><script>let x</script>";

        assert_eq!(words(html), "Fish & chips Cost 4 € &euro; 1 < 2");
    }

    #[test]
    fn should_keep_a_document_with_everything_that_is_in_it() {
        let frame = "<iframe title=\"P\" src=\"page://localhost/w1/-/p1?theme=light&amp;revision=1\" class=\"f\"></iframe>";
        let drawn = format!("<h1>A</h1>{frame}<link href=x>");
        assert_eq!(pages_in(&drawn), [["w1", "-", "p1"].map(str::to_owned)]);

        let file = document(
            "A \"B\" </title>",
            &drawn,
            ".f { color: red }</style><script>",
            Some("teal"),
            |id| (id == "p1").then(|| "<p>Price \"4\"</p>".to_owned()),
        );

        assert!(file.contains("data-theme=\"light\" data-project=\"teal\""));
        assert!(file.contains("<title>A &quot;B&quot; &lt;/title&gt;</title>"));
        assert!(
            file.contains("http-equiv=\"Content-Security-Policy\" content=\"default-src 'none';")
        );
        assert!(file.contains("srcdoc=\"&lt;!doctype html&gt;"));
        assert!(file.contains("&lt;p&gt;Price &quot;4&quot;&lt;/p&gt;"));
        assert!(!file.contains("page://") && !file.contains("<script") && file.contains("<x-link"));
        assert!(file.contains("--code-keyword"));
    }

    #[test]
    fn should_name_a_file_so_that_every_disk_takes_it() {
        assert_eq!(file_name("Load test 🎉", "html"), "Load test 🎉.html");
        assert_eq!(file_name("../a/b: c\n", "md"), "-a-b- c.md");
        assert_eq!(file_name(" .. ", "md"), "Copy.md");
    }
}
