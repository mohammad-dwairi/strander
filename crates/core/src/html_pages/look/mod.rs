//! What a page looks like that has no style of its own: the colours, the typefaces and the style of Strander, in the file
//! itself.

use std::fmt::Write;
use std::sync::LazyLock;

use base64::Engine;
use base64::engine::general_purpose::STANDARD;

/// The colours of Strander, by the names that they have in the app.
const TOKENS: &str = include_str!("../../../../../src/styles/tokens.css");
const STYLE: &str = include_str!("page.css");

/// The colours of code, which a copy of a document can have in it.
pub(super) const CODE: &str = include_str!("../../../../../src/styles/code-themes.css");

/// The typefaces of Strander, as they are in the packages that the page of the app has them from.
const FONTS: [(&str, u16, &[u8]); 3] = [
    (
        "Inter",
        400,
        include_bytes!("typefaces/inter-latin-400-normal.woff2"),
    ),
    (
        "Inter",
        600,
        include_bytes!("typefaces/inter-latin-600-normal.woff2"),
    ),
    (
        "Bricolage Grotesque",
        700,
        include_bytes!("typefaces/bricolage-grotesque-latin-700-normal.woff2"),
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

pub(super) fn file(html: &str, Look { is_light, project }: Look<'_>, head: &str) -> String {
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
